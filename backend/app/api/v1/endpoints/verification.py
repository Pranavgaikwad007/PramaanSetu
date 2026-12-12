"""Public report verification endpoint foundation (live engine scheduled for Phases 5-6)."""

from fastapi import APIRouter

from app.core.exceptions import NotImplementedPhaseError
from app.schemas.common import ErrorEnvelope
from app.schemas.domain import PublicVerificationOut

router = APIRouter(prefix="/verify", tags=["verification"])


@router.get(
    "/{verification_id}",
    response_model=PublicVerificationOut,
    responses={501: {"model": ErrorEnvelope}},
    summary="Verify medical report registration without PII (Phases 5-6)",
)
def verify_by_id(verification_id: str) -> PublicVerificationOut:
    """Explicitly reports pending integration; never returns fabricated verification verdicts."""
    raise NotImplementedPhaseError(
        code="VERIFICATION_ENGINE_PENDING",
        message=(
            "Public blockchain verification requires Phases 5-6 integration. "
            "No simulated verification was performed."
        ),
    )


@router.post(
    "/{verification_id}/file",
    response_model=PublicVerificationOut,
    responses={501: {"model": ErrorEnvelope}},
    summary="Verify uploaded document bytes against anchored commitment (Phases 5-6)",
)
def verify_uploaded_file(verification_id: str) -> PublicVerificationOut:
    """Explicitly reports pending integration; never stores unshared verification files."""
    raise NotImplementedPhaseError(
        code="VERIFICATION_ENGINE_PENDING",
        message=(
            "Document integrity verification against anchored commitments requires Phases 5-6. "
            "No simulated verification was performed."
        ),
    )
