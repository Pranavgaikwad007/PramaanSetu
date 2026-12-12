"""Patient domain endpoint contracts (fail-closed until Phase 3)."""

from fastapi import APIRouter

from app.api.dependencies import CurrentUser
from app.core.exceptions import NotImplementedPhaseError
from app.schemas.common import ErrorEnvelope
from app.schemas.domain import PatientProfileOut

router = APIRouter(prefix="/patients", tags=["patients"])


@router.get(
    "/me",
    response_model=PatientProfileOut,
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="Retrieve authenticated patient profile (Phase 3)",
)
def get_patient_profile(current_user: CurrentUser) -> PatientProfileOut:
    raise NotImplementedPhaseError("Patient profile retrieval requires Phase 3.")
