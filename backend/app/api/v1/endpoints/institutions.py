"""Healthcare institution directory, workspace, patient association, and report requests."""

from __future__ import annotations

from datetime import UTC, datetime
from uuid import UUID

from fastapi import APIRouter, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.api.dependencies import CurrentUser, DbSession, InstitutionUser
from app.core.exceptions import NotFoundError, PermissionDeniedError, ValidationDomainError
from app.models.enums import (
    AuditOutcome,
    InstitutionApprovalStatus,
    MembershipStatus,
    NotificationCategory,
    PatientAssociationStatus,
    ReportRequestStatus,
)
from app.models.identity import Profile
from app.models.institutions import Institution, InstitutionMembership, PatientAssociation
from app.models.monitoring import Notification
from app.models.reports import MedicalReport, ReportRequest
from app.schemas.common import ErrorEnvelope
from app.schemas.domain import InstitutionMembershipOut, InstitutionOut
from app.schemas.sprint1 import (
    ApprovedInstitutionOptionOut,
    InstitutionPatientOut,
    ReportRequestOut,
    ReportRequestStatusUpdateRequest,
)
from app.schemas.sprint2 import MedicalReportDetailOut
from app.services.audit_service import record_audit_event
from app.services.portal_queries import (
    query_institution_patients,
    query_report_requests,
    serialize_report_request,
)
from app.services.report_service import serialize_medical_report_detail

router = APIRouter(prefix="/institutions", tags=["institutions"])


def _get_caller_institution(
    db: Session, user_id: UUID
) -> tuple[Institution, InstitutionMembership]:
    membership = db.scalar(
        select(InstitutionMembership)
        .options(joinedload(InstitutionMembership.institution))
        .where(
            InstitutionMembership.user_id == user_id,
            InstitutionMembership.status == MembershipStatus.ACTIVE,
        )
    )
    if membership is None or membership.institution is None:
        raise NotFoundError(
            code="INSTITUTION_MEMBERSHIP_NOT_FOUND",
            message="No active institution membership was found for this account.",
        )
    return membership.institution, membership


def _require_approved_institution(inst: Institution) -> None:
    if inst.approval_status != InstitutionApprovalStatus.APPROVED:
        raise PermissionDeniedError(
            code="INSTITUTION_NOT_APPROVED",
            message=(
                "Your institution must be approved by an administrator before processing "
                "requests or associating patients."
            ),
        )


@router.get(
    "/approved",
    response_model=list[ApprovedInstitutionOptionOut],
    responses={401: {"model": ErrorEnvelope}},
    summary="List approved hospitals and diagnostic labs available for report requests",
)
def list_approved_institutions(
    current_user: CurrentUser,
    db: DbSession,
) -> list[ApprovedInstitutionOptionOut]:
    rows = db.scalars(
        select(Institution)
        .where(Institution.approval_status == InstitutionApprovalStatus.APPROVED)
        .order_by(Institution.name.asc())
    ).all()
    return [ApprovedInstitutionOptionOut.model_validate(r) for r in rows]


@router.get(
    "/me",
    response_model=InstitutionOut,
    responses={
        401: {"model": ErrorEnvelope},
        403: {"model": ErrorEnvelope},
        404: {"model": ErrorEnvelope},
    },
    summary="Retrieve authenticated institution profile and approval status",
)
def get_my_institution(
    institution_user: InstitutionUser,
    db: DbSession,
) -> InstitutionOut:
    inst, _ = _get_caller_institution(db, institution_user.user_id)
    return InstitutionOut.model_validate(inst)


@router.get(
    "/me/members",
    response_model=list[InstitutionMembershipOut],
    responses={401: {"model": ErrorEnvelope}, 403: {"model": ErrorEnvelope}},
    summary="List memberships scoped strictly to caller institution",
)
def list_institution_members(
    institution_user: InstitutionUser,
    db: DbSession,
) -> list[InstitutionMembershipOut]:
    inst, _ = _get_caller_institution(db, institution_user.user_id)
    members = db.scalars(
        select(InstitutionMembership)
        .where(InstitutionMembership.institution_id == inst.id)
        .order_by(InstitutionMembership.created_at.asc())
    ).all()
    return [InstitutionMembershipOut.model_validate(m) for m in members]


@router.get(
    "/me/patients",
    response_model=list[InstitutionPatientOut],
    responses={401: {"model": ErrorEnvelope}, 403: {"model": ErrorEnvelope}},
    summary="List patients formally associated with this institution",
)
def list_institution_patients(
    institution_user: InstitutionUser,
    db: DbSession,
) -> list[InstitutionPatientOut]:
    inst, _ = _get_caller_institution(db, institution_user.user_id)
    return query_institution_patients(db, institution_id=inst.id)


@router.post(
    "/me/patients/{patient_user_id}/associate",
    response_model=InstitutionPatientOut,
    status_code=status.HTTP_200_OK,
    responses={
        401: {"model": ErrorEnvelope},
        403: {"model": ErrorEnvelope},
        404: {"model": ErrorEnvelope},
    },
    summary="Verify and associate an existing patient with this approved institution",
)
def associate_patient_with_institution(
    patient_user_id: UUID,
    institution_user: InstitutionUser,
    db: DbSession,
) -> InstitutionPatientOut:
    inst, _ = _get_caller_institution(db, institution_user.user_id)
    _require_approved_institution(inst)

    patient = db.scalar(
        select(Profile)
        .options(joinedload(Profile.patient_profile))
        .where(Profile.id == patient_user_id)
    )
    if patient is None or patient.patient_profile is None:
        raise NotFoundError(
            code="PATIENT_NOT_FOUND",
            message="Target patient account was not found.",
        )

    assoc = db.scalar(
        select(PatientAssociation).where(
            PatientAssociation.institution_id == inst.id,
            PatientAssociation.patient_user_id == patient_user_id,
        )
    )
    if assoc is None:
        assoc = PatientAssociation(
            institution_id=inst.id,
            patient_user_id=patient_user_id,
            associated_by_user_id=institution_user.user_id,
            status=PatientAssociationStatus.ACTIVE,
        )
        db.add(assoc)
    else:
        assoc.status = PatientAssociationStatus.ACTIVE
        assoc.associated_by_user_id = institution_user.user_id

    record_audit_event(
        db,
        actor_user_id=institution_user.user_id,
        actor_role=institution_user.primary_role,
        action="PATIENT_ASSOCIATION_VERIFIED",
        resource_type="patient_association",
        resource_id=f"{inst.id}:{patient_user_id}",
        outcome=AuditOutcome.SUCCESS,
        metadata={"institution_id": str(inst.id), "patient_user_id": str(patient_user_id)},
    )
    db.flush()
    db.refresh(assoc)

    return InstitutionPatientOut(
        association_id=assoc.id,
        patient_user_id=patient.id,
        full_name=patient.full_name,
        email=patient.email,
        patient_reference_code=patient.patient_profile.patient_reference_code,
        association_status=assoc.status.value,
        created_at=assoc.created_at,
    )


@router.get(
    "/me/report-requests",
    response_model=list[ReportRequestOut],
    responses={401: {"model": ErrorEnvelope}, 403: {"model": ErrorEnvelope}},
    summary="List incoming patient report requests strictly for caller institution",
)
def list_institution_report_requests(
    institution_user: InstitutionUser,
    db: DbSession,
) -> list[ReportRequestOut]:
    inst, _ = _get_caller_institution(db, institution_user.user_id)
    return query_report_requests(db, institution_id=inst.id)


@router.patch(
    "/me/report-requests/{request_id}",
    response_model=ReportRequestOut,
    responses={
        401: {"model": ErrorEnvelope},
        403: {"model": ErrorEnvelope},
        404: {"model": ErrorEnvelope},
        422: {"model": ErrorEnvelope},
    },
    summary="Update incoming report request status within caller institution scope",
)
def update_institution_report_request(
    request_id: UUID,
    payload: ReportRequestStatusUpdateRequest,
    institution_user: InstitutionUser,
    db: DbSession,
) -> ReportRequestOut:
    inst, _ = _get_caller_institution(db, institution_user.user_id)
    _require_approved_institution(inst)

    req = db.scalar(
        select(ReportRequest)
        .options(
            joinedload(ReportRequest.patient).joinedload(Profile.patient_profile),
            joinedload(ReportRequest.institution),
        )
        .where(
            ReportRequest.id == request_id,
            ReportRequest.institution_id == inst.id,
        )
    )
    if req is None:
        raise NotFoundError(
            code="REPORT_REQUEST_NOT_FOUND",
            message="Report request was not found for this institution.",
        )

    if payload.status == ReportRequestStatus.FULFILLED:
        if payload.linked_report_id is None:
            raise ValidationDomainError(
                code="LINKED_REPORT_REQUIRED",
                message=(
                    "A report request cannot be marked FULFILLED until an actual issued "
                    "report is linked to it."
                ),
            )
        assoc = db.scalar(
            select(PatientAssociation).where(
                PatientAssociation.institution_id == inst.id,
                PatientAssociation.patient_user_id == req.patient_user_id,
                PatientAssociation.status == PatientAssociationStatus.ACTIVE,
            )
        )
        if assoc is None:
            raise ValidationDomainError(
                code="PATIENT_ASSOCIATION_REQUIRED",
                message=(
                    "Patient association must be verified before fulfilling this report request."
                ),
            )
        report = db.scalar(
            select(MedicalReport).where(
                MedicalReport.id == payload.linked_report_id,
                MedicalReport.institution_id == inst.id,
                MedicalReport.patient_user_id == req.patient_user_id,
            )
        )
        if report is None:
            raise ValidationDomainError(
                code="INVALID_LINKED_REPORT",
                message=(
                    "Linked medical report must belong to this institution and requesting patient."
                ),
            )
        req.linked_report_id = report.id

    req.status = payload.status
    req.status_note = payload.status_note.strip() if payload.status_note else None
    req.handled_by_user_id = institution_user.user_id
    req.handled_at = datetime.now(UTC)

    db.add(
        Notification(
            recipient_user_id=req.patient_user_id,
            category=NotificationCategory.REPORT,
            title=f"Report request {payload.status.value.lower()}",
            body=(
                f"{inst.name} updated your {req.report_type} request status "
                f"to {payload.status.value}."
            ),
            resource_type="report_request",
            resource_id=req.id,
        )
    )
    record_audit_event(
        db,
        actor_user_id=institution_user.user_id,
        actor_role=institution_user.primary_role,
        action="REPORT_REQUEST_STATUS_UPDATED",
        resource_type="report_request",
        resource_id=str(req.id),
        outcome=AuditOutcome.SUCCESS,
        metadata={"status": payload.status.value, "institution_id": str(inst.id)},
    )
    db.flush()
    db.refresh(req)
    return serialize_report_request(db, req)


@router.get(
    "/me/reports",
    response_model=list[MedicalReportDetailOut],
    responses={401: {"model": ErrorEnvelope}, 403: {"model": ErrorEnvelope}},
    summary="List issued medical reports belonging strictly to caller institution",
)
def list_institution_reports(
    institution_user: InstitutionUser,
    db: DbSession,
) -> list[MedicalReportDetailOut]:
    inst, _ = _get_caller_institution(db, institution_user.user_id)
    rows = (
        db.scalars(
            select(MedicalReport)
            .options(
                joinedload(MedicalReport.patient).joinedload(Profile.patient_profile),
                joinedload(MedicalReport.institution),
                joinedload(MedicalReport.versions),
            )
            .where(MedicalReport.institution_id == inst.id)
            .order_by(MedicalReport.created_at.desc())
        )
        .unique()
        .all()
    )
    return [serialize_medical_report_detail(db, r) for r in rows]
