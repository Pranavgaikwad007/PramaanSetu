"""Security helpers, Supabase JWT verification (JWKS ES256/RS256 & HS256), and DB RBAC."""

from __future__ import annotations

import logging
import time
from dataclasses import dataclass
from threading import Lock
from typing import Annotated, Any
from uuid import UUID

import httpx
import jwt
from fastapi import Depends, Header
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.exceptions import AuthenticationError, PermissionDeniedError
from app.core.rls import apply_pg_rls_context
from app.models.enums import AccountStatus, MembershipStatus, RoleGrantStatus, UserRoleType
from app.models.identity import Profile
from app.utils.identifiers import sha256_hex

logger = logging.getLogger("pramaansetu.security")

_JWKS_CACHE: dict[str, tuple[float, jwt.PyJWKSet]] = {}
_JWKS_LOCK = Lock()


@dataclass(frozen=True)
class AuthenticatedContext:
    """Server-verified caller identity backed by Supabase Auth JWT + PostgreSQL roles."""

    user_id: UUID
    email: str
    full_name: str
    primary_role: str
    roles: tuple[str, ...]
    account_status: str
    institution_id: UUID | None = None


def hash_share_token(raw_token: str) -> str:
    """Compute canonical SHA-256 hex digest for sharing links; plaintext is never persisted."""
    return sha256_hex(raw_token)


def hash_client_ip(ip_address: str | None) -> str | None:
    """Return one-way SHA-256 digest of client IP for privacy-safe audit telemetry."""
    if not ip_address:
        return None
    return sha256_hex(ip_address.strip())


def clear_jwks_cache() -> None:
    """Clear cached Supabase JWKS keys (useful in tests and key-rotation handlers)."""
    with _JWKS_LOCK:
        _JWKS_CACHE.clear()


def _get_jwks_set(settings: Settings, *, force_refresh: bool = False) -> jwt.PyJWKSet:
    if not settings.supabase_url:
        raise AuthenticationError(
            code="AUTHENTICATION_REQUIRED",
            message="Supabase authentication provider is not configured.",
        )

    jwks_url = f"{settings.supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json"
    now = time.monotonic()

    if not force_refresh:
        with _JWKS_LOCK:
            cached = _JWKS_CACHE.get(jwks_url)
            if cached and now - cached[0] < settings.supabase_jwks_cache_ttl_seconds:
                return cached[1]

    headers: dict[str, str] = {}
    if settings.effective_supabase_publishable_key:
        headers["apikey"] = settings.effective_supabase_publishable_key

    try:
        response = httpx.get(jwks_url, headers=headers, timeout=6.0)
        response.raise_for_status()
        payload = response.json()
        key_set = jwt.PyJWKSet.from_dict(payload)
    except Exception as exc:
        logger.warning("Failed to fetch Supabase JWKS keys: %s", type(exc).__name__)
        raise AuthenticationError(
            code="AUTHENTICATION_REQUIRED",
            message="Authentication key verification failed.",
        ) from exc

    with _JWKS_LOCK:
        _JWKS_CACHE[jwks_url] = (now, key_set)
    return key_set


def decode_supabase_jwt(token: str, settings: Settings) -> dict[str, Any]:
    """Verify and decode a Supabase Auth JWT access token."""
    try:
        header = jwt.get_unverified_header(token)
        alg = str(header.get("alg", "")).upper()
        kid = header.get("kid")
    except jwt.PyJWTError as exc:
        raise AuthenticationError(
            code="AUTHENTICATION_REQUIRED",
            message="Authentication is required to access this resource.",
        ) from exc

    try:
        if alg == "HS256":
            if not settings.supabase_jwt_secret:
                raise AuthenticationError(
                    code="AUTHENTICATION_REQUIRED",
                    message="Authentication is required to access this resource.",
                )
            claims: dict[str, Any] = jwt.decode(
                token,
                settings.supabase_jwt_secret,
                algorithms=["HS256"],
                options={"verify_aud": False, "require": ["sub", "exp"]},
                leeway=10,
            )
        elif alg in {"ES256", "RS256", "EdDSA"}:
            jwk_set = _get_jwks_set(settings)
            try:
                signing_key = jwk_set[kid] if kid else jwk_set.keys[0]
            except (KeyError, IndexError):
                jwk_set = _get_jwks_set(settings, force_refresh=True)
                try:
                    signing_key = jwk_set[kid] if kid else jwk_set.keys[0]
                except (KeyError, IndexError) as exc:
                    raise AuthenticationError(
                        code="AUTHENTICATION_REQUIRED",
                        message="Authentication is required to access this resource.",
                    ) from exc

            claims = jwt.decode(
                token,
                signing_key.key,
                algorithms=[alg],
                options={"verify_aud": False, "require": ["sub", "exp"]},
                leeway=10,
            )
        else:
            raise AuthenticationError(
                code="AUTHENTICATION_REQUIRED",
                message="Unsupported authentication token algorithm.",
            )
    except AuthenticationError:
        raise
    except jwt.PyJWTError as exc:
        raise AuthenticationError(
            code="AUTHENTICATION_REQUIRED",
            message="Invalid or expired authentication token.",
        ) from exc

    aud = claims.get("aud")
    if aud is not None and aud != "authenticated":
        if not (isinstance(aud, list) and "authenticated" in aud):
            raise AuthenticationError(
                code="AUTHENTICATION_REQUIRED",
                message="Invalid authentication token audience.",
            )

    return claims


def extract_bearer_token(authorization: str | None) -> str:
    """Parse Authorization: Bearer <jwt> header cleanly."""
    if not authorization:
        raise AuthenticationError(
            code="AUTHENTICATION_REQUIRED",
            message="Authentication is required to access this resource.",
        )
    parts = authorization.strip().split(None, 1)
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        raise AuthenticationError(
            code="AUTHENTICATION_REQUIRED",
            message="Authentication is required to access this resource.",
        )
    return parts[1].strip()


def resolve_authenticated_context(
    *,
    token: str,
    db: Session,
    settings: Settings,
) -> AuthenticatedContext:
    """Validate token and load authoritative PostgreSQL identity & roles."""
    claims = decode_supabase_jwt(token, settings)
    try:
        user_id = UUID(str(claims["sub"]))
    except (ValueError, KeyError) as exc:
        raise AuthenticationError(
            code="AUTHENTICATION_REQUIRED",
            message="Authentication subject is invalid.",
        ) from exc

    apply_pg_rls_context(db, actor_user_id=user_id, auth_stage="auth_op")

    profile = db.scalar(
        select(Profile)
        .options(
            selectinload(Profile.roles),
            selectinload(Profile.institution_memberships),
        )
        .where(Profile.id == user_id)
    )
    if profile is None:
        raise AuthenticationError(
            code="PROFILE_NOT_PROVISIONED",
            message="Authenticated user profile is not provisioned in PramaanSetu.",
        )

    if profile.account_status in {AccountStatus.SUSPENDED, AccountStatus.DEACTIVATED}:
        raise PermissionDeniedError(
            code="ACCOUNT_DISABLED",
            message="This user account has been suspended or deactivated.",
        )

    active_roles = [r for r in profile.roles if r.status == RoleGrantStatus.ACTIVE]
    if not active_roles:
        raise PermissionDeniedError(
            code="ROLE_NOT_ASSIGNED",
            message="No active server-authorized role is assigned to this account.",
        )

    primary_grant = next((r for r in active_roles if r.is_primary), active_roles[0])
    role_names = tuple(r.role.value for r in active_roles)
    active_membership = next(
        (m for m in profile.institution_memberships if m.status == MembershipStatus.ACTIVE),
        None,
    )
    inst_id: UUID | None = active_membership.institution_id if active_membership else None

    apply_pg_rls_context(
        db,
        actor_user_id=profile.id,
        actor_role=primary_grant.role.value,
        institution_id=inst_id,
        auth_stage="authenticated",
    )

    return AuthenticatedContext(
        user_id=profile.id,
        email=profile.email,
        full_name=profile.full_name,
        primary_role=primary_grant.role.value,
        roles=role_names,
        account_status=profile.account_status.value,
        institution_id=inst_id,
    )


def require_authenticated_user(
    authorization: Annotated[str | None, Header()] = None,
    db: Annotated[Session, Depends(get_db)] = ...,  # type: ignore[assignment]
    settings: Annotated[Settings, Depends(get_settings)] = ...,  # type: ignore[assignment]
) -> AuthenticatedContext:
    """FastAPI dependency enforcing verified Supabase JWT + authoritative PostgreSQL roles."""
    token = extract_bearer_token(authorization)
    return resolve_authenticated_context(token=token, db=db, settings=settings)


def require_roles(*allowed_roles: UserRoleType):
    """Build FastAPI dependency enforcing server-authorized roles."""
    allowed_set = {role.value for role in allowed_roles}

    def _dependency(
        current_user: Annotated[AuthenticatedContext, Depends(require_authenticated_user)],
    ) -> AuthenticatedContext:
        if not (set(current_user.roles) & allowed_set):
            raise PermissionDeniedError(
                code="INSUFFICIENT_ROLE",
                message="You do not have the required role to access this resource.",
            )
        return current_user

    return _dependency


# Backwards-compatible alias for earlier imports
require_phase3_authentication = require_authenticated_user
