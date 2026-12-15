"""Administrative governance, live database metrics, approvals, and drilldown endpoints."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query
from sqlalchemy import func, select
from sqlalchemy.orm import joinedload

from app.api.dependencies import AdminUser, DbSession
from app.api.v1.endpoints.sharing import _serialize_sharing_grant
from app.core.exceptions import NotFoundError, NotImplementedPhaseError
from app.models.enums import (
    AuditOutcome,
    DoctorVerificationStatus,
    InstitutionApprovalStatus,
    NotificationCategory,
    ReportAccessEventType,
    ReportRequestStatus,
    UserRoleType,
)
from app.models.identity import DoctorProfile, PatientProfile, Profile
from app.models.institutions import Institution
from app.models.monitoring import Notification, VerificationEvent
from app.models.reports import MedicalReport, ReportAccessEvent, ReportRequest
from app.models.sharing import SharingGrant
from app.schemas.common import ErrorEnvelope
from app.schemas.domain import (
    BlockchainTransactionOut,
    InstitutionDecisionRequest,
    InstitutionOut,
)
from app.schemas.sprint1 import (
    AdminDecisionNoteRequest,
    AdminDoctorItemOut,
    AdminInstitutionDrilldownOut,
    AdminInstitutionItemOut,
    AdminPatientItemOut,
    AdminReportMetadataOut,
    AdminStatsOut,
    ReportAccessEventOut,
    ReportRequestOut,
)
from app.schemas.sprint2 import AdminVerificationEventOut, SharingGrantEnrichedOut
from app.services.audit_service import record_audit_event
from app.services.portal_queries import (
    build_admin_doctor_item,
    build_admin_institution_item,
    query_institution_patients,
    query_report_access_events,
    query_report_metadata,
    query_report_requests,
)

router = APIRouter(tags=["administration"])


@router.get(
    "/admin/stats",
    response_model=AdminStatsOut,
    responses={401: {"model": ErrorEnvelope}, 403: {"model": ErrorEnvelope}},
    summary="Live PostgreSQL governance counts (zero fabricated figures)",
)
def admin_stats(admin_user: AdminUser, db: DbSession) -> AdminStatsOut:
    total_patients = db.scalar(select(func.count(PatientProfile.id))) or 0
    total_doctors = db.scalar(select(func.count(DoctorProfile.id))) or 0
    total_institutions = db.scalar(select(func.count(Institution.id))) or 0

    approved_institutions = (
        db.scalar(
            select(func.count(Institution.id)).where(
                Institution.approval_status == InstitutionApprovalStatus.APPROVED
            )
        )
        or 0
    )
    pending_institutions = (
        db.scalar(
            select(func.count(Institution.id)).where(
                Institution.approval_status == InstitutionApprovalStatus.PENDING_REVIEW
            )
        )
        or 0
    )

    approved_doctors = (
        db.scalar(
            select(func.count(DoctorProfile.id)).where(
                DoctorProfile.verification_status == DoctorVerificationStatus.VERIFIED
            )
        )
        or 0
    )
    pending_doctors = (
        db.scalar(
            select(func.count(DoctorProfile.id)).where(
                DoctorProfile.verification_status == DoctorVerificationStatus.PENDING_VERIFICATION
            )
        )
        or 0
    )

    total_issued_reports = db.scalar(select(func.count(MedicalReport.id))) or 0

    pending_report_requests = (
        db.scalar(
            select(func.count(ReportRequest.id)).where(
                ReportRequest.status == ReportRequestStatus.PENDING
            )
        )
        or 0
    )
    processing_report_requests = (
        db.scalar(
            select(func.count(ReportRequest.id)).where(
                ReportRequest.status == ReportRequestStatus.PROCESSING
            )
        )
        or 0
    )
    completed_report_requests = (
        db.scalar(
            select(func.count(ReportRequest.id)).where(
                ReportRequest.status == ReportRequestStatus.FULFILLED
            )
        )
        or 0
    )
    rejected_report_requests = (
        db.scalar(
            select(func.count(ReportRequest.id)).where(
                ReportRequest.status == ReportRequestStatus.REJECTED
            )
        )
        or 0
    )

    report_views_count = (
        db.scalar(
            select(func.count(ReportAccessEvent.id)).where(
                ReportAccessEvent.event_type == ReportAccessEventType.VIEW
            )
        )
        or 0
    )
    report_downloads_count = (
        db.scalar(
            select(func.count(ReportAccessEvent.id)).where(
                ReportAccessEvent.event_type == ReportAccessEventType.DOWNLOAD
            )
        )
        or 0
    )

    return AdminStatsOut(
        total_patients=int(total_patients),
        total_doctors=int(total_doctors),
        total_institutions=int(total_institutions),
        approved_institutions=int(approved_institutions),
        pending_institutions=int(pending_institutions),
        approved_doctors=int(approved_doctors),
        pending_doctors=int(pending_doctors),
        total_issued_reports=int(total_issued_reports),
        pending_report_requests=int(pending_report_requests),
        processing_report_requests=int(processing_report_requests),
        completed_report_requests=int(completed_report_requests),
        rejected_report_requests=int(rejected_report_requests),
        report_views_count=int(report_views_count),
        report_downloads_count=int(report_downloads_count),
    )


@router.get(
    "/admin/analytics",
    response_model=AdminStatsOut,
    responses={401: {"model": ErrorEnvelope}, 403: {"model": ErrorEnvelope}},
    summary="Platform analytics overview backed by live PostgreSQL counts",
)
def admin_analytics(admin_user: AdminUser, db: DbSession) -> AdminStatsOut:
    return admin_stats(admin_user, db)


@router.get(
    "/admin/patients",
    response_model=list[AdminPatientItemOut],
    responses={401: {"model": ErrorEnvelope}, 403: {"model": ErrorEnvelope}},
    summary="List registered patients for administrative management",
)
def admin_list_patients(
    admin_user: AdminUser,
    db: DbSession,
    search: str | None = Query(default=None),
) -> list[AdminPatientItemOut]:
    stmt = (
        select(PatientProfile)
        .options(joinedload(PatientProfile.user))
        .order_by(PatientProfile.created_at.desc())
    )
    if search and search.strip():
        term = f"%{search.strip().lower()}%"
        stmt = stmt.join(Profile, PatientProfile.user_id == Profile.id).where(
            func.lower(Profile.full_name).like(term)
            | func.lower(Profile.email).like(term)
            | func.lower(PatientProfile.patient_reference_code).like(term)
        )
    patients = db.scalars(stmt).all()
    items: list[AdminPatientItemOut] = []
    for pat in patients:
        report_count = (
            db.scalar(
                select(func.count(MedicalReport.id)).where(
                    MedicalReport.patient_user_id == pat.user_id
                )
            )
            or 0
        )
        request_count = (
            db.scalar(
                select(func.count(ReportRequest.id)).where(
                    ReportRequest.patient_user_id == pat.user_id
                )
            )
            or 0
        )
        items.append(
            AdminPatientItemOut(
                user_id=pat.user_id,
                full_name=pat.user.full_name,
                email=pat.user.email,
                phone=pat.user.phone,
                patient_reference_code=pat.patient_reference_code,
                account_status=pat.user.account_status,
                report_count=int(report_count),
                request_count=int(request_count),
                created_at=pat.created_at,
            )
        )
    return items


@router.get(
    "/admin/doctors",
    response_model=list[AdminDoctorItemOut],
    responses={401: {"model": ErrorEnvelope}, 403: {"model": ErrorEnvelope}},
    summary="List registered doctors and verification statuses",
)
def admin_list_doctors(
    admin_user: AdminUser,
    db: DbSession,
    status_filter: Annotated[DoctorVerificationStatus | None, Query(alias="status")] = None,
    search: str | None = None,
) -> list[AdminDoctorItemOut]:
    stmt = (
        select(DoctorProfile)
        .options(
            joinedload(DoctorProfile.user),
            joinedload(DoctorProfile.affiliated_institution),
        )
        .order_by(DoctorProfile.created_at.desc())
    )
    if status_filter is not None:
        stmt = stmt.where(DoctorProfile.verification_status == status_filter)
    if search and search.strip():
        term = f"%{search.strip().lower()}%"
        stmt = stmt.join(Profile, DoctorProfile.user_id == Profile.id).where(
            func.lower(Profile.full_name).like(term)
            | func.lower(Profile.email).like(term)
            | func.lower(DoctorProfile.medical_registration_number).like(term)
            | func.lower(DoctorProfile.specialization).like(term)
        )
    doctors = db.scalars(stmt).all()
    return [build_admin_doctor_item(doc) for doc in doctors]


@router.post(
    "/admin/doctors/{doctor_profile_id}/approve",
    response_model=AdminDoctorItemOut,
    responses={
        401: {"model": ErrorEnvelope},
        403: {"model": ErrorEnvelope},
        404: {"model": ErrorEnvelope},
    },
    summary="Verify/approve registered doctor credentials",
)
def admin_approve_doctor(
    doctor_profile_id: UUID,
    admin_user: AdminUser,
    db: DbSession,
) -> AdminDoctorItemOut:
    doc = db.scalar(
        select(DoctorProfile)
        .options(
            joinedload(DoctorProfile.user),
            joinedload(DoctorProfile.affiliated_institution),
        )
        .where(DoctorProfile.id == doctor_profile_id)
    )
    if doc is None:
        raise NotFoundError(code="DOCTOR_NOT_FOUND", message="Doctor profile was not found.")

    now = datetime.now(UTC)
    doc.verification_status = DoctorVerificationStatus.VERIFIED
    doc.verified_by = admin_user.user_id
    doc.verified_at = now
    doc.rejection_reason = None

    db.add(
        Notification(
            recipient_user_id=doc.user_id,
            category=NotificationCategory.SECURITY,
            title="Doctor credentials verified",
            body="Your medical credentials have been verified by PramaanSetu governance.",
            resource_type="doctor_profile",
            resource_id=doc.id,
        )
    )
    record_audit_event(
        db,
        actor_user_id=admin_user.user_id,
        actor_role=UserRoleType.SUPER_ADMIN.value,
        action="DOCTOR_APPROVED",
        resource_type="doctor_profile",
        resource_id=str(doc.id),
        outcome=AuditOutcome.SUCCESS,
        metadata={"doctor_user_id": str(doc.user_id)},
    )
    db.flush()
    db.refresh(doc)
    return build_admin_doctor_item(doc)


@router.post(
    "/admin/doctors/{doctor_profile_id}/reject",
    response_model=AdminDoctorItemOut,
    responses={
        401: {"model": ErrorEnvelope},
        403: {"model": ErrorEnvelope},
        404: {"model": ErrorEnvelope},
    },
    summary="Reject doctor verification request",
)
def admin_reject_doctor(
    doctor_profile_id: UUID,
    payload: AdminDecisionNoteRequest,
    admin_user: AdminUser,
    db: DbSession,
) -> AdminDoctorItemOut:
    doc = db.scalar(
        select(DoctorProfile)
        .options(
            joinedload(DoctorProfile.user),
            joinedload(DoctorProfile.affiliated_institution),
        )
        .where(DoctorProfile.id == doctor_profile_id)
    )
    if doc is None:
        raise NotFoundError(code="DOCTOR_NOT_FOUND", message="Doctor profile was not found.")

    doc.verification_status = DoctorVerificationStatus.REJECTED
    doc.verified_by = admin_user.user_id
    doc.verified_at = datetime.now(UTC)
    doc.rejection_reason = (
        payload.reason or "Rejected during administrative credential verification."
    )

    db.add(
        Notification(
            recipient_user_id=doc.user_id,
            category=NotificationCategory.SECURITY,
            title="Doctor verification update",
            body=f"Your verification application status is REJECTED: {doc.rejection_reason}",
            resource_type="doctor_profile",
            resource_id=doc.id,
        )
    )
    record_audit_event(
        db,
        actor_user_id=admin_user.user_id,
        actor_role=UserRoleType.SUPER_ADMIN.value,
        action="DOCTOR_REJECTED",
        resource_type="doctor_profile",
        resource_id=str(doc.id),
        outcome=AuditOutcome.SUCCESS,
        metadata={"reason": doc.rejection_reason},
    )
    db.flush()
    db.refresh(doc)
    return build_admin_doctor_item(doc)


@router.get(
    "/admin/institutions",
    response_model=list[AdminInstitutionItemOut],
    responses={401: {"model": ErrorEnvelope}, 403: {"model": ErrorEnvelope}},
    summary="List institutions with live aggregate counts for governance review",
)
def admin_list_institutions(
    admin_user: AdminUser,
    db: DbSession,
    status_filter: Annotated[InstitutionApprovalStatus | None, Query(alias="status")] = None,
    search: str | None = None,
) -> list[AdminInstitutionItemOut]:
    stmt = select(Institution).order_by(Institution.created_at.desc())
    if status_filter is not None:
        stmt = stmt.where(Institution.approval_status == status_filter)
    if search and search.strip():
        term = f"%{search.strip().lower()}%"
        stmt = stmt.where(
            func.lower(Institution.name).like(term)
            | func.lower(Institution.registration_number).like(term)
            | func.lower(Institution.official_email).like(term)
        )
    institutions = db.scalars(stmt).all()
    return [build_admin_institution_item(db, inst) for inst in institutions]


@router.get(
    "/admin/institutions/{institution_id}/overview",
    response_model=AdminInstitutionDrilldownOut,
    responses={
        401: {"model": ErrorEnvelope},
        403: {"model": ErrorEnvelope},
        404: {"model": ErrorEnvelope},
    },
    summary="Inspect single institution patients, doctors, report requests, metadata, and activity",
)
def admin_institution_overview(
    institution_id: UUID,
    admin_user: AdminUser,
    db: DbSession,
) -> AdminInstitutionDrilldownOut:
    inst = db.get(Institution, institution_id)
    if inst is None:
        raise NotFoundError(code="INSTITUTION_NOT_FOUND", message="Institution was not found.")

    doctors = db.scalars(
        select(DoctorProfile)
        .options(
            joinedload(DoctorProfile.user),
            joinedload(DoctorProfile.affiliated_institution),
        )
        .where(DoctorProfile.affiliated_institution_id == institution_id)
        .order_by(DoctorProfile.created_at.desc())
    ).all()

    return AdminInstitutionDrilldownOut(
        institution=build_admin_institution_item(db, inst),
        associated_patients=query_institution_patients(db, institution_id=institution_id),
        affiliated_doctors=[build_admin_doctor_item(d) for d in doctors],
        report_requests=query_report_requests(db, institution_id=institution_id),
        issued_reports=query_report_metadata(db, institution_id=institution_id),
        access_events=query_report_access_events(db, institution_id=institution_id),
    )


@router.post(
    "/admin/institutions/{institution_id}/approve",
    response_model=InstitutionOut,
    responses={
        401: {"model": ErrorEnvelope},
        403: {"model": ErrorEnvelope},
        404: {"model": ErrorEnvelope},
    },
    summary="Approve healthcare institution for trusted operations",
)
def admin_approve_institution(
    institution_id: UUID,
    admin_user: AdminUser,
    db: DbSession,
) -> InstitutionOut:
    inst = db.get(Institution, institution_id)
    if inst is None:
        raise NotFoundError(code="INSTITUTION_NOT_FOUND", message="Institution was not found.")

    inst.approval_status = InstitutionApprovalStatus.APPROVED
    inst.reviewed_by = admin_user.user_id
    inst.reviewed_at = datetime.now(UTC)
    inst.rejection_or_suspension_reason = None

    if inst.created_by_user_id is not None:
        db.add(
            Notification(
                recipient_user_id=inst.created_by_user_id,
                category=NotificationCategory.INSTITUTION,
                title="Institution approved",
                body=f"{inst.name} has been approved by PramaanSetu administration.",
                resource_type="institution",
                resource_id=inst.id,
            )
        )
    record_audit_event(
        db,
        actor_user_id=admin_user.user_id,
        actor_role=UserRoleType.SUPER_ADMIN.value,
        action="INSTITUTION_APPROVED",
        resource_type="institution",
        resource_id=str(inst.id),
        outcome=AuditOutcome.SUCCESS,
        metadata={"institution_name": inst.name},
    )
    db.flush()
    db.refresh(inst)
    return InstitutionOut.model_validate(inst)


@router.post(
    "/admin/institutions/{institution_id}/reject",
    response_model=InstitutionOut,
    responses={
        401: {"model": ErrorEnvelope},
        403: {"model": ErrorEnvelope},
        404: {"model": ErrorEnvelope},
    },
    summary="Reject healthcare institution application",
)
def admin_reject_institution(
    institution_id: UUID,
    payload: InstitutionDecisionRequest,
    admin_user: AdminUser,
    db: DbSession,
) -> InstitutionOut:
    inst = db.get(Institution, institution_id)
    if inst is None:
        raise NotFoundError(code="INSTITUTION_NOT_FOUND", message="Institution was not found.")

    inst.approval_status = InstitutionApprovalStatus.REJECTED
    inst.reviewed_by = admin_user.user_id
    inst.reviewed_at = datetime.now(UTC)
    inst.rejection_or_suspension_reason = payload.reason.strip()

    if inst.created_by_user_id is not None:
        db.add(
            Notification(
                recipient_user_id=inst.created_by_user_id,
                category=NotificationCategory.INSTITUTION,
                title="Institution application rejected",
                body=f"{inst.name} application was rejected: {inst.rejection_or_suspension_reason}",
                resource_type="institution",
                resource_id=inst.id,
            )
        )
    record_audit_event(
        db,
        actor_user_id=admin_user.user_id,
        actor_role=UserRoleType.SUPER_ADMIN.value,
        action="INSTITUTION_REJECTED",
        resource_type="institution",
        resource_id=str(inst.id),
        outcome=AuditOutcome.SUCCESS,
        metadata={"reason": inst.rejection_or_suspension_reason},
    )
    db.flush()
    db.refresh(inst)
    return InstitutionOut.model_validate(inst)


@router.post(
    "/admin/institutions/{institution_id}/revoke",
    response_model=InstitutionOut,
    responses={
        401: {"model": ErrorEnvelope},
        403: {"model": ErrorEnvelope},
        404: {"model": ErrorEnvelope},
    },
    summary="Revoke healthcare institution authorization",
)
def admin_revoke_institution(
    institution_id: UUID,
    payload: InstitutionDecisionRequest,
    admin_user: AdminUser,
    db: DbSession,
) -> InstitutionOut:
    inst = db.get(Institution, institution_id)
    if inst is None:
        raise NotFoundError(code="INSTITUTION_NOT_FOUND", message="Institution was not found.")

    inst.approval_status = InstitutionApprovalStatus.REVOKED
    inst.reviewed_by = admin_user.user_id
    inst.reviewed_at = datetime.now(UTC)
    inst.rejection_or_suspension_reason = payload.reason.strip()

    record_audit_event(
        db,
        actor_user_id=admin_user.user_id,
        actor_role=UserRoleType.SUPER_ADMIN.value,
        action="INSTITUTION_REVOKED",
        resource_type="institution",
        resource_id=str(inst.id),
        outcome=AuditOutcome.SUCCESS,
        metadata={"reason": inst.rejection_or_suspension_reason},
    )
    db.flush()
    db.refresh(inst)
    return InstitutionOut.model_validate(inst)


@router.get(
    "/admin/reports/metadata",
    response_model=list[AdminReportMetadataOut],
    responses={401: {"model": ErrorEnvelope}, 403: {"model": ErrorEnvelope}},
    summary="Inspect non-confidential medical report metadata across the platform",
)
def admin_report_metadata(
    admin_user: AdminUser,
    db: DbSession,
    institution_id: UUID | None = None,
    search: str | None = None,
) -> list[AdminReportMetadataOut]:
    return query_report_metadata(db, institution_id=institution_id, search=search)


@router.get(
    "/admin/report-requests",
    response_model=list[ReportRequestOut],
    responses={401: {"model": ErrorEnvelope}, 403: {"model": ErrorEnvelope}},
    summary="Inspect patient-to-institution report requests metadata",
)
def admin_list_report_requests(
    admin_user: AdminUser,
    db: DbSession,
    institution_id: UUID | None = None,
    status_filter: Annotated[ReportRequestStatus | None, Query(alias="status")] = None,
) -> list[ReportRequestOut]:
    return query_report_requests(db, institution_id=institution_id, status_filter=status_filter)


@router.get(
    "/admin/report-access-events",
    response_model=list[ReportAccessEventOut],
    responses={401: {"model": ErrorEnvelope}, 403: {"model": ErrorEnvelope}},
    summary="Inspect report views and downloads access telemetry",
)
def admin_report_access_events(
    admin_user: AdminUser,
    db: DbSession,
    institution_id: UUID | None = None,
) -> list[ReportAccessEventOut]:
    return query_report_access_events(db, institution_id=institution_id)


@router.get(
    "/admin/sharing-grants",
    response_model=list[SharingGrantEnrichedOut],
    responses={401: {"model": ErrorEnvelope}, 403: {"model": ErrorEnvelope}},
    summary="Inspect patient-controlled doctor sharing grant metadata",
)
def admin_list_sharing_grants(
    admin_user: AdminUser,
    db: DbSession,
) -> list[SharingGrantEnrichedOut]:
    rows = (
        db.scalars(
            select(SharingGrant)
            .options(
                joinedload(SharingGrant.report),
                joinedload(SharingGrant.patient),
                joinedload(SharingGrant.grantee),
            )
            .order_by(SharingGrant.created_at.desc())
            .limit(100)
        )
        .unique()
        .all()
    )
    return [_serialize_sharing_grant(db, g) for g in rows]


@router.get(
    "/admin/verification-events",
    response_model=list[AdminVerificationEventOut],
    responses={401: {"model": ErrorEnvelope}, 403: {"model": ErrorEnvelope}},
    summary="Inspect public verification attempt history without PII",
)
def admin_list_verification_events(
    admin_user: AdminUser,
    db: DbSession,
) -> list[AdminVerificationEventOut]:
    rows = db.scalars(
        select(VerificationEvent).order_by(VerificationEvent.verified_at.desc()).limit(100)
    ).all()
    return [
        AdminVerificationEventOut(
            id=ev.id,
            report_id=ev.report_id,
            verification_id_input=ev.verification_id_input,
            verification_method=ev.verification_method,
            verdict=ev.verdict,
            file_integrity_checked=ev.file_integrity_checked,
            issuer_trusted=ev.issuer_trusted,
            correlation_id=ev.correlation_id,
            verified_at=ev.verified_at,
        )
        for ev in rows
    ]


@router.get(
    "/blockchain/transactions",
    response_model=list[BlockchainTransactionOut],
    responses={
        401: {"model": ErrorEnvelope},
        403: {"model": ErrorEnvelope},
        501: {"model": ErrorEnvelope},
    },
    summary="Monitor blockchain transactions (Sprint 2 / Phase 5)",
)
def list_blockchain_transactions(admin_user: AdminUser) -> list[BlockchainTransactionOut]:
    raise NotImplementedPhaseError(
        "Blockchain transaction monitoring is scheduled for Sprint 2 / Phase 5."
    )


@router.post(
    "/blockchain/transactions/{tx_id}/retry",
    response_model=BlockchainTransactionOut,
    responses={
        401: {"model": ErrorEnvelope},
        403: {"model": ErrorEnvelope},
        501: {"model": ErrorEnvelope},
    },
    summary="Retry failed blockchain transaction (Sprint 2 / Phase 5)",
)
def retry_blockchain_transaction(
    tx_id: UUID,
    admin_user: AdminUser,
) -> BlockchainTransactionOut:
    raise NotImplementedPhaseError(
        "Blockchain transaction retries are scheduled for Sprint 2 / Phase 5."
    )
