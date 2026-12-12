"""Doctor domain endpoint contracts (fail-closed until Phase 3)."""

from fastapi import APIRouter

from app.api.dependencies import CurrentUser
from app.core.exceptions import NotImplementedPhaseError
from app.schemas.common import ErrorEnvelope
from app.schemas.domain import DoctorProfileOut

router = APIRouter(prefix="/doctors", tags=["doctors"])


@router.get(
    "/me",
    response_model=DoctorProfileOut,
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="Retrieve authenticated doctor profile and verification state (Phase 3)",
)
def get_doctor_profile(current_user: CurrentUser) -> DoctorProfileOut:
    raise NotImplementedPhaseError("Doctor profile retrieval requires Phase 3.")
