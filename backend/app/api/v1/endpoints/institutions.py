"""Institution onboarding and membership endpoint contracts (fail-closed until Phase 3)."""

from fastapi import APIRouter

from app.api.dependencies import CurrentUser
from app.core.exceptions import NotImplementedPhaseError
from app.schemas.common import ErrorEnvelope
from app.schemas.domain import (
    InstitutionCreateRequest,
    InstitutionMembershipOut,
    InstitutionOut,
)

router = APIRouter(prefix="/institutions", tags=["institutions"])


@router.post(
    "",
    response_model=InstitutionOut,
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="Submit institution onboarding application (Phase 3)",
)
def submit_institution_application(
    _payload: InstitutionCreateRequest,
    current_user: CurrentUser,
) -> InstitutionOut:
    raise NotImplementedPhaseError("Institution onboarding requires Phase 3.")


@router.get(
    "/me",
    response_model=InstitutionOut,
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="View affiliated institution status (Phase 3)",
)
def get_my_institution(current_user: CurrentUser) -> InstitutionOut:
    raise NotImplementedPhaseError("Institution profile lookup requires Phase 3.")


@router.get(
    "/me/members",
    response_model=list[InstitutionMembershipOut],
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="List institution memberships (Phase 3)",
)
def list_institution_members(current_user: CurrentUser) -> list[InstitutionMembershipOut]:
    raise NotImplementedPhaseError("Institution member management requires Phase 3.")
