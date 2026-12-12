"""Audit trail endpoint contracts (fail-closed until Phases 3 and 8)."""

from fastapi import APIRouter

from app.api.dependencies import CurrentUser
from app.core.exceptions import NotImplementedPhaseError
from app.schemas.common import ErrorEnvelope, PaginatedResponse
from app.schemas.domain import AuditEventOut

router = APIRouter(prefix="/audit", tags=["audit"])


@router.get(
    "/events",
    response_model=PaginatedResponse[AuditEventOut],
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="Inspect authorized audit trail events (Phases 3 and 8)",
)
def list_audit_events(current_user: CurrentUser) -> PaginatedResponse[AuditEventOut]:
    raise NotImplementedPhaseError("Audit log inspection requires Phases 3 and 8.")
