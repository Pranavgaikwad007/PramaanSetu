"""Supabase Auth REST adapter for server-controlled registration, login, and session ops."""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Any
from uuid import UUID

import httpx

from app.core.config import Settings
from app.core.exceptions import (
    AuthenticationError,
    ConflictError,
    ServiceUnavailableError,
    ValidationDomainError,
)

logger = logging.getLogger("pramaansetu.supabase.auth")


@dataclass(frozen=True)
class SupabaseAuthSession:
    access_token: str
    refresh_token: str | None
    expires_in: int | None
    token_type: str
    user_id: UUID
    email: str
    email_confirmed: bool


@dataclass(frozen=True)
class SupabaseAdminUser:
    id: UUID
    email: str
    email_confirmed: bool


def _require_supabase_config(settings: Settings, *, need_secret: bool = False) -> tuple[str, str]:
    if not settings.supabase_url:
        raise ServiceUnavailableError(
            code="SUPABASE_NOT_CONFIGURED",
            message="Supabase authentication endpoint is not configured.",
        )
    if need_secret:
        key = settings.effective_supabase_secret_key
        if not key:
            raise ServiceUnavailableError(
                code="SUPABASE_SECRET_KEY_MISSING",
                message="Server authentication secret key is not configured.",
            )
        return settings.supabase_url.rstrip("/"), key

    pub_key = settings.effective_supabase_publishable_key
    if not pub_key:
        raise ServiceUnavailableError(
            code="SUPABASE_PUBLISHABLE_KEY_MISSING",
            message="Supabase publishable key is not configured.",
        )
    return settings.supabase_url.rstrip("/"), pub_key


def admin_create_auth_user(
    settings: Settings,
    *,
    email: str,
    password: str,
    full_name: str,
    email_confirm: bool = True,
    app_metadata: dict[str, Any] | None = None,
) -> SupabaseAdminUser:
    """Create a user in Supabase Auth via server-side Admin API."""
    base_url, secret_key = _require_supabase_config(settings, need_secret=True)
    headers = {
        "apikey": secret_key,
        "Authorization": f"Bearer {secret_key}",
        "Content-Type": "application/json",
    }
    payload: dict[str, Any] = {
        "email": email.strip().lower(),
        "password": password,
        "email_confirm": email_confirm,
        "user_metadata": {"full_name": full_name.strip()},
        "app_metadata": app_metadata or {},
    }

    try:
        res = httpx.post(
            f"{base_url}/auth/v1/admin/users",
            headers=headers,
            json=payload,
            timeout=12.0,
        )
    except httpx.HTTPError as exc:
        logger.warning("Supabase Admin create user network error: %s", type(exc).__name__)
        raise ServiceUnavailableError(
            code="AUTH_PROVIDER_UNAVAILABLE",
            message="Unable to reach authentication service. Please try again.",
        ) from exc

    if res.status_code in {409, 422}:
        data = _safe_json(res)
        msg = str(data.get("msg") or data.get("message") or "").lower()
        if "already" in msg or "exists" in msg or "registered" in msg:
            raise ConflictError(
                code="EMAIL_ALREADY_REGISTERED",
                message="An account with this email address is already registered.",
            )
        raise ValidationDomainError(
            code="REGISTRATION_REJECTED",
            message=str(data.get("msg") or data.get("message") or "Registration was rejected."),
        )

    if res.status_code >= 400:
        logger.warning("Supabase Admin create user failed with HTTP %s", res.status_code)
        raise ServiceUnavailableError(
            code="AUTH_PROVIDER_ERROR",
            message="Authentication service could not create the account.",
        )

    data = _safe_json(res)
    user_id = UUID(str(data["id"]))
    return SupabaseAdminUser(
        id=user_id,
        email=str(data.get("email") or email.strip().lower()),
        email_confirmed=bool(data.get("email_confirmed_at") or email_confirm),
    )


def admin_delete_auth_user(settings: Settings, user_id: UUID) -> None:
    """Compensating cleanup if PostgreSQL profile creation fails after auth user creation."""
    try:
        base_url, secret_key = _require_supabase_config(settings, need_secret=True)
        headers = {
            "apikey": secret_key,
            "Authorization": f"Bearer {secret_key}",
        }
        httpx.delete(
            f"{base_url}/auth/v1/admin/users/{user_id}",
            headers=headers,
            timeout=8.0,
        )
    except Exception as exc:
        logger.warning("Compensating Supabase auth user cleanup failed: %s", type(exc).__name__)


def sign_in_with_password(
    settings: Settings,
    *,
    email: str,
    password: str,
) -> SupabaseAuthSession:
    """Authenticate credentials against Supabase Auth password grant."""
    base_url, pub_key = _require_supabase_config(settings, need_secret=False)
    headers = {
        "apikey": pub_key,
        "Content-Type": "application/json",
    }
    try:
        res = httpx.post(
            f"{base_url}/auth/v1/token?grant_type=password",
            headers=headers,
            json={"email": email.strip().lower(), "password": password},
            timeout=12.0,
        )
    except httpx.HTTPError as exc:
        logger.warning("Supabase sign-in network error: %s", type(exc).__name__)
        raise ServiceUnavailableError(
            code="AUTH_PROVIDER_UNAVAILABLE",
            message="Unable to reach authentication service.",
        ) from exc

    if res.status_code in {400, 401}:
        data = _safe_json(res)
        desc = str(
            data.get("error_description") or data.get("msg") or data.get("message") or ""
        ).lower()
        if "confirm" in desc:
            raise AuthenticationError(
                code="EMAIL_NOT_CONFIRMED",
                message="Please confirm your email address before signing in.",
            )
        raise AuthenticationError(
            code="INVALID_CREDENTIALS",
            message="Invalid email address or password.",
        )

    if res.status_code >= 400:
        raise ServiceUnavailableError(
            code="AUTH_PROVIDER_ERROR",
            message="Authentication service returned an unexpected error.",
        )

    data = _safe_json(res)
    user_obj = data.get("user") or {}
    return SupabaseAuthSession(
        access_token=str(data["access_token"]),
        refresh_token=data.get("refresh_token"),
        expires_in=data.get("expires_in"),
        token_type=str(data.get("token_type") or "bearer"),
        user_id=UUID(str(user_obj["id"])),
        email=str(user_obj.get("email") or email.strip().lower()),
        email_confirmed=bool(user_obj.get("email_confirmed_at")),
    )


def refresh_supabase_session(
    settings: Settings,
    *,
    refresh_token: str,
) -> SupabaseAuthSession:
    """Refresh an active Supabase Auth session using a refresh token."""
    base_url, pub_key = _require_supabase_config(settings, need_secret=False)
    headers = {
        "apikey": pub_key,
        "Content-Type": "application/json",
    }
    try:
        res = httpx.post(
            f"{base_url}/auth/v1/token?grant_type=refresh_token",
            headers=headers,
            json={"refresh_token": refresh_token},
            timeout=12.0,
        )
    except httpx.HTTPError as exc:
        raise ServiceUnavailableError(
            code="AUTH_PROVIDER_UNAVAILABLE",
            message="Unable to reach authentication service.",
        ) from exc

    if res.status_code >= 400:
        raise AuthenticationError(
            code="SESSION_REFRESH_FAILED",
            message="Session expired. Please sign in again.",
        )

    data = _safe_json(res)
    user_obj = data.get("user") or {}
    return SupabaseAuthSession(
        access_token=str(data["access_token"]),
        refresh_token=data.get("refresh_token"),
        expires_in=data.get("expires_in"),
        token_type=str(data.get("token_type") or "bearer"),
        user_id=UUID(str(user_obj["id"])),
        email=str(user_obj.get("email") or ""),
        email_confirmed=bool(user_obj.get("email_confirmed_at")),
    )


def sign_out_access_token(settings: Settings, *, access_token: str) -> None:
    """Invalidate current Supabase session token (best-effort on logout)."""
    try:
        base_url, pub_key = _require_supabase_config(settings, need_secret=False)
        headers = {
            "apikey": pub_key,
            "Authorization": f"Bearer {access_token}",
        }
        httpx.post(f"{base_url}/auth/v1/logout", headers=headers, timeout=6.0)
    except Exception:
        pass


def send_password_recovery(
    settings: Settings,
    *,
    email: str,
    redirect_to: str | None = None,
) -> None:
    """Trigger Supabase Auth password recovery email without enumerating users."""
    base_url, pub_key = _require_supabase_config(settings, need_secret=False)
    headers = {
        "apikey": pub_key,
        "Content-Type": "application/json",
    }
    body: dict[str, Any] = {"email": email.strip().lower()}
    if redirect_to:
        body["redirect_to"] = redirect_to
    try:
        httpx.post(f"{base_url}/auth/v1/recover", headers=headers, json=body, timeout=10.0)
    except httpx.HTTPError as exc:
        raise ServiceUnavailableError(
            code="AUTH_PROVIDER_UNAVAILABLE",
            message="Unable to reach authentication service.",
        ) from exc


def _safe_json(res: httpx.Response) -> dict[str, Any]:
    try:
        parsed = res.json()
        return parsed if isinstance(parsed, dict) else {}
    except Exception:
        return {}
