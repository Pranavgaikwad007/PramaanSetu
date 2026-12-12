"""Security helpers and Phase 2 fail-closed authentication stubs."""

from __future__ import annotations

from dataclasses import dataclass
from uuid import UUID

from app.core.exceptions import AuthenticationError
from app.utils.identifiers import sha256_hex


@dataclass(frozen=True)
class AuthenticatedContext:
    """Server-verified caller identity populated in Phase 3 Supabase JWT verification."""

    user_id: UUID
    email: str
    primary_role: str


def hash_share_token(raw_token: str) -> str:
    """Compute canonical SHA-256 hex digest for sharing links; plaintext is never persisted."""
    return sha256_hex(raw_token)


def hash_client_ip(ip_address: str | None) -> str | None:
    """Return one-way SHA-256 digest of client IP for privacy-safe audit telemetry."""
    if not ip_address:
        return None
    return sha256_hex(ip_address.strip())


def require_phase3_authentication() -> AuthenticatedContext:
    """Fail-closed authentication boundary until Phase 3 Supabase Auth JWT verification lands."""
    raise AuthenticationError(
        code="AUTHENTICATION_REQUIRED",
        message=(
            "Authentication is required. Server-side Supabase JWT verification is "
            "scheduled for Phase 3."
        ),
    )
