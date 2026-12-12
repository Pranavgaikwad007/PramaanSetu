"""Medical reports and immutable versions endpoint contracts (fail-closed until Phases 3-4)."""

from uuid import UUID

from fastapi import APIRouter

from app.api.dependencies import CurrentUser
from app.core.exceptions import NotImplementedPhaseError
from app.schemas.common import ErrorEnvelope, MessageResponse, PaginatedResponse
from app.schemas.domain import MedicalReportOut, ReportVersionOut

router = APIRouter(prefix="/reports", tags=["reports"])


@router.get(
    "",
    response_model=PaginatedResponse[MedicalReportOut],
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="List authorized medical reports (Phases 3-4)",
)
def list_reports(current_user: CurrentUser) -> PaginatedResponse[MedicalReportOut]:
    raise NotImplementedPhaseError("Report listing requires Phases 3-4.")


@router.post(
    "",
    response_model=MedicalReportOut,
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="Issue encrypted medical report (Phase 4)",
)
def issue_report(current_user: CurrentUser) -> MedicalReportOut:
    raise NotImplementedPhaseError("Medical report issuance requires Phase 4.")


@router.get(
    "/{report_id}",
    response_model=MedicalReportOut,
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="Retrieve report metadata (Phases 3-4)",
)
def get_report(report_id: UUID, current_user: CurrentUser) -> MedicalReportOut:
    raise NotImplementedPhaseError("Report retrieval requires Phases 3-4.")


@router.get(
    "/{report_id}/versions",
    response_model=list[ReportVersionOut],
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="List immutable versions for a medical report (Phase 4)",
)
def list_report_versions(report_id: UUID, current_user: CurrentUser) -> list[ReportVersionOut]:
    raise NotImplementedPhaseError("Report version listing requires Phase 4.")


@router.post(
    "/{report_id}/versions",
    response_model=ReportVersionOut,
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="Issue superseding corrected report version (Phase 4)",
)
def create_report_version(report_id: UUID, current_user: CurrentUser) -> ReportVersionOut:
    raise NotImplementedPhaseError("Report versioning requires Phase 4.")


@router.post(
    "/{report_id}/revoke",
    response_model=MessageResponse,
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="Revoke issued medical report (Phases 4-5)",
)
def revoke_report(report_id: UUID, current_user: CurrentUser) -> MessageResponse:
    raise NotImplementedPhaseError("Report revocation requires Phases 4-5.")
