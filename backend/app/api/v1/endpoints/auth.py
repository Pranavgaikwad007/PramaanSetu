"""Authentication endpoint contracts (fail-closed until Phase 3 Supabase JWT integration)."""

from fastapi import APIRouter

from app.api.dependencies import CurrentUser
from app.core.exceptions import NotImplementedPhaseError
from app.schemas.common import ErrorEnvelope, MessageResponse
from app.schemas.domain import RoleOnboardingRequest

router = APIRouter(prefix="/auth", tags=["auth"])


@router.get(
    "/session",
    response_model=MessageResponse,
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="Inspect server-verified session (Phase 3)",
)
def get_session(current_user: CurrentUser) -> MessageResponse:
    """Requires Phase 3 server-side Supabase JWT verification."""
    raise NotImplementedPhaseError("Session introspection requires Phase 3.")


@router.post(
    "/role-onboarding",
    response_model=MessageResponse,
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="Complete initial role profile onboarding (Phase 3)",
)
def complete_role_onboarding(
    _payload: RoleOnboardingRequest,
    current_user: CurrentUser,
) -> MessageResponse:
    """Requires Phase 3 server-side authentication and role assignment."""
    raise NotImplementedPhaseError("Role onboarding requires Phase 3.")
