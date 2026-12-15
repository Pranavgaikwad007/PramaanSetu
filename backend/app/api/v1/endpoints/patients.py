"""Patient domain endpoints: profile, owned medical reports, and institution report requests."""

from __future__ import annotations

from fastapi import APIRouter, status
from sqlalchemy import select
from sqlalchemy.orm import joinedload

from app.api.dependencies import DbSession, PatientUser
from app.core.exceptions import NotFoundError, ValidationDomainError
from app.models.enums import (
    AuditOutcome,
    InstitutionApprovalStatus,
    MembershipStatus,
    NotificationCategory,
    ReportRequestStatus,
)
from app.models.identity import PatientProfile, Profile
from app.models.institutions import Institution
from app.models.monitoring import Notification
from app.models.reports import MedicalReport, ReportRequest
from app.schemas.common import ErrorEnvelope
from app.schemas.domain import PatientProfileOut
from app.schemas.sprint1 import ReportRequestCreateRequest, ReportRequestOut
from app.schemas.sprint2 import MedicalReportDetailOut
from app.services.audit_service import record_audit_event
from app.services.portal_queries import query_report_requests, serialize_report_request
from app.services.report_service import serialize_medical_report_detail

router = APIRouter(prefix="/patients", tags=["patients"])


@router.get(
    "/me",
    response_model=PatientProfileOut,
    responses={
        401: {"model": ErrorEnvelope},
        403: {"model": ErrorEnvelope},
        404: {"model": ErrorEnvelope},
    },
    summary="Retrieve authenticated patient profile",
)
def get_patient_profile(current_user: PatientUser, db: DbSession) -> PatientProfileOut:
    pat = db.scalar(select(PatientProfile).where(PatientProfile.user_id == current_user.user_id))
    if pat is None:
        raise NotFoundError(
            code="PATIENT_PROFILE_NOT_FOUND",
            message="Patient profile record was not found.",
        )
    return PatientProfileOut.model_validate(pat)


@router.get(
    "/me/reports",
    response_model=list[MedicalReportDetailOut],
    responses={401: {"model": ErrorEnvelope}, 403: {"model": ErrorEnvelope}},
    summary="List medical reports owned strictly by authenticated patient",
)
def list_my_patient_reports(
    current_user: PatientUser,
    db: DbSession,
) -> list[MedicalReportDetailOut]:
    rows = (
        db.scalars(
            select(MedicalReport)
            .options(
                joinedload(MedicalReport.patient).joinedload(Profile.patient_profile),
                joinedload(MedicalReport.institution),
                joinedload(MedicalReport.versions),
            )
            .where(MedicalReport.patient_user_id == current_user.user_id)
            .order_by(MedicalReport.created_at.desc())
        )
        .unique()
        .all()
    )
    return [serialize_medical_report_detail(db, r) for r in rows]


@router.get(
    "/me/report-requests",
    response_model=list[ReportRequestOut],
    responses={401: {"model": ErrorEnvelope}, 403: {"model": ErrorEnvelope}},
    summary="List report issuance requests created by authenticated patient",
)
def list_my_report_requests(
    current_user: PatientUser,
    db: DbSession,
) -> list[ReportRequestOut]:
    return query_report_requests(db, patient_user_id=current_user.user_id)


@router.post(
    "/me/report-requests",
    response_model=ReportRequestOut,
    status_code=status.HTTP_201_CREATED,
    responses={
        401: {"model": ErrorEnvelope},
        403: {"model": ErrorEnvelope},
        404: {"model": ErrorEnvelope},
        422: {"model": ErrorEnvelope},
    },
    summary="Submit a medical report issuance request to an approved hospital or laboratory",
)
def create_report_request(
    payload: ReportRequestCreateRequest,
    current_user: PatientUser,
    db: DbSession,
) -> ReportRequestOut:
    institution = db.scalar(
        select(Institution)
        .options(joinedload(Institution.memberships))
        .where(Institution.id == payload.institution_id)
    )
    if institution is None:
        raise NotFoundError(
            code="INSTITUTION_NOT_FOUND",
            message="Selected healthcare institution was not found.",
        )

    if institution.approval_status != InstitutionApprovalStatus.APPROVED:
        raise ValidationDomainError(
            code="INSTITUTION_NOT_APPROVED",
            message="Report requests can only be addressed to approved healthcare institutions.",
        )

    req = ReportRequest(
        patient_user_id=current_user.user_id,
        institution_id=institution.id,
        report_type=payload.report_type.strip(),
        test_date=payload.test_date,
        reference_number=payload.reference_number.strip() if payload.reference_number else None,
        patient_message=payload.patient_message.strip() if payload.patient_message else None,
        status=ReportRequestStatus.PENDING,
    )
    db.add(req)
    db.flush()

    for member in institution.memberships:
        if member.status == MembershipStatus.ACTIVE:
            db.add(
                Notification(
                    recipient_user_id=member.user_id,
                    category=NotificationCategory.REPORT,
                    title="New patient report request",
                    body=(
                        f"{current_user.full_name} requested a {req.report_type} report "
                        f"(test date {req.test_date.isoformat()})."
                    ),
                    resource_type="report_request",
                    resource_id=req.id,
                )
            )

    record_audit_event(
        db,
        actor_user_id=current_user.user_id,
        actor_role=current_user.primary_role,
        action="REPORT_REQUEST_CREATED",
        resource_type="report_request",
        resource_id=str(req.id),
        outcome=AuditOutcome.SUCCESS,
        metadata={"institution_id": str(institution.id), "report_type": req.report_type},
    )
    db.flush()
    db.refresh(req)
    return serialize_report_request(db, req)
