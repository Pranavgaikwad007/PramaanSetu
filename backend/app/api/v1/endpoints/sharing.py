"""Consent-driven patient sharing grants and doctor access request workflows."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import APIRouter, Request, status
from sqlalchemy import func, select
from sqlalchemy.orm import joinedload

from app.api.dependencies import CurrentUser, DbSession, DoctorUser, PatientUser
from app.core.exceptions import (
    ConflictError,
    NotFoundError,
    NotImplementedPhaseError,
    PermissionDeniedError,
    ValidationDomainError,
)
from app.core.rls import apply_pg_rls_context
from app.models.enums import (
    AccessRequestStatus,
    AuditOutcome,
    DoctorVerificationStatus,
    NotificationCategory,
    ReportLifecycleStatus,
    SharingGrantStatus,
    SharingGrantType,
    UserRoleType,
)
from app.models.identity import DoctorProfile, Profile
from app.models.monitoring import Notification
from app.models.reports import MedicalReport
from app.models.sharing import AccessRequest, SharingGrant
from app.schemas.common import ErrorEnvelope, MessageResponse
from app.schemas.sprint2 import (
    AccessRequestByVerificationCreateRequest,
    AccessRequestEnrichedOut,
    DoctorShareGrantCreateRequest,
    SharingGrantEnrichedOut,
)
from app.services.audit_service import record_audit_event

router = APIRouter(tags=["sharing"])


def _serialize_sharing_grant(
    db: DbSession,
    grant: SharingGrant,
    *,
    report_title: str | None = None,
    verification_id: str | None = None,
) -> SharingGrantEnrichedOut:
    report = grant.report or db.get(MedicalReport, grant.report_id)
    patient = grant.patient or db.get(Profile, grant.patient_user_id)
    grantee = grant.grantee or (
        db.get(Profile, grant.grantee_user_id) if grant.grantee_user_id else None
    )
    grantee_doc = (
        db.scalar(select(DoctorProfile).where(DoctorProfile.user_id == grant.grantee_user_id))
        if grant.grantee_user_id
        else None
    )

    now = datetime.now(UTC)
    expires_at = grant.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=UTC)
    effective_status = grant.status
    if effective_status == SharingGrantStatus.ACTIVE and expires_at <= now:
        effective_status = SharingGrantStatus.EXPIRED

    return SharingGrantEnrichedOut(
        id=grant.id,
        report_id=grant.report_id,
        report_title=report.report_title if report else (report_title or "Medical Report"),
        verification_id=report.verification_id if report else (verification_id or ""),
        patient_user_id=grant.patient_user_id,
        patient_name=patient.full_name if patient else "Patient",
        grantee_user_id=grant.grantee_user_id,
        grantee_name=grantee.full_name if grantee else None,
        grantee_specialization=grantee_doc.specialization if grantee_doc else None,
        grant_type=grant.grant_type,
        can_view=grant.can_view,
        can_download=grant.can_download,
        max_views=grant.max_views,
        view_count=grant.view_count,
        status=effective_status,
        valid_from=grant.valid_from,
        expires_at=grant.expires_at,
        revoked_at=grant.revoked_at,
        created_at=grant.created_at,
    )


def _serialize_access_request(
    db: DbSession,
    req: AccessRequest,
    *,
    report_title: str | None = None,
    verification_id: str | None = None,
) -> AccessRequestEnrichedOut:
    doc_profile = db.scalar(
        select(DoctorProfile)
        .options(joinedload(DoctorProfile.user))
        .where(DoctorProfile.user_id == req.requester_doctor_id)
    )
    patient = req.patient or db.get(Profile, req.patient_user_id)
    report = req.report or (db.get(MedicalReport, req.report_id) if req.report_id else None)

    return AccessRequestEnrichedOut(
        id=req.id,
        requester_doctor_id=req.requester_doctor_id,
        doctor_name=(
            doc_profile.user.full_name
            if doc_profile and doc_profile.user
            else "Registered Doctor"
        ),
        doctor_specialization=doc_profile.specialization if doc_profile else None,
        patient_user_id=req.patient_user_id,
        patient_name=patient.full_name if patient else "Patient",
        report_id=req.report_id,
        report_title=report.report_title if report else report_title,
        verification_id=report.verification_id if report else verification_id,
        purpose=req.purpose,
        requested_duration_hours=req.requested_duration_hours,
        status=req.status,
        responded_at=req.responded_at,
        expires_at=req.expires_at,
        created_at=req.created_at,
    )


@router.post(
    "/access-requests",
    response_model=AccessRequestEnrichedOut,
    status_code=status.HTTP_201_CREATED,
    responses={
        401: {"model": ErrorEnvelope},
        403: {"model": ErrorEnvelope},
        404: {"model": ErrorEnvelope},
        409: {"model": ErrorEnvelope},
        422: {"model": ErrorEnvelope},
    },
    summary="Verified doctor requests patient authorization for a specific report verification ID",
)
def create_access_request(
    payload: AccessRequestByVerificationCreateRequest,
    doctor_user: DoctorUser,
    db: DbSession,
    request: Request,
) -> AccessRequestEnrichedOut:
    doc = db.scalar(select(DoctorProfile).where(DoctorProfile.user_id == doctor_user.user_id))
    if doc is None or doc.verification_status != DoctorVerificationStatus.VERIFIED:
        raise PermissionDeniedError(
            code="DOCTOR_NOT_VERIFIED",
            message=(
                "Your doctor credentials must be verified by an administrator before "
                "requesting access to patient medical reports."
            ),
        )

    normalized_vid = payload.verification_id.strip().upper()
    # Temporarily resolve report ownership via public verification ID without broad RLS relaxation
    apply_pg_rls_context(
        db,
        actor_user_id=doctor_user.user_id,
        actor_role=doctor_user.primary_role,
        institution_id=doctor_user.institution_id,
        auth_stage="public_verify",
    )
    report = db.scalar(
        select(MedicalReport).where(func.upper(MedicalReport.verification_id) == normalized_vid)
    )
    apply_pg_rls_context(
        db,
        actor_user_id=doctor_user.user_id,
        actor_role=doctor_user.primary_role,
        institution_id=doctor_user.institution_id,
        auth_stage="authenticated",
    )

    if report is None:
        raise NotFoundError(
            code="REPORT_NOT_FOUND",
            message=f"No medical report exists with verification ID {normalized_vid}.",
        )
    if report.patient_user_id == doctor_user.user_id:
        raise ValidationDomainError(
            code="SELF_ACCESS_REQUEST_INVALID",
            message="Cannot request doctor consent for your own patient record.",
        )
    if report.lifecycle_status == ReportLifecycleStatus.REVOKED:
        raise ConflictError(
            code="REPORT_REVOKED",
            message="This medical report has been revoked and cannot be requested.",
        )

    existing_pending = db.scalar(
        select(AccessRequest).where(
            AccessRequest.requester_doctor_id == doctor_user.user_id,
            AccessRequest.report_id == report.id,
            AccessRequest.status == AccessRequestStatus.PENDING,
        )
    )
    if existing_pending is not None:
        raise ConflictError(
            code="ACCESS_REQUEST_ALREADY_PENDING",
            message="You already have a pending access request for this medical report.",
        )

    now = datetime.now(UTC)
    access_req = AccessRequest(
        requester_doctor_id=doctor_user.user_id,
        patient_user_id=report.patient_user_id,
        report_id=report.id,
        institution_id=report.institution_id,
        purpose=payload.purpose.strip(),
        requested_duration_hours=payload.requested_duration_hours,
        status=AccessRequestStatus.PENDING,
        expires_at=now + timedelta(days=7),
    )
    db.add(access_req)
    db.flush()

    db.add(
        Notification(
            recipient_user_id=report.patient_user_id,
            category=NotificationCategory.CONSENT,
            title="New doctor report access request",
            body=(
                f"Dr. {doctor_user.full_name} requested {payload.requested_duration_hours}-hour "
                f"access to '{report.report_title}' ({report.verification_id})."
            ),
            resource_type="access_request",
            resource_id=access_req.id,
        )
    )
    record_audit_event(
        db,
        actor_user_id=doctor_user.user_id,
        actor_role=doctor_user.primary_role,
        action="ACCESS_REQUEST_CREATED",
        resource_type="access_request",
        resource_id=str(access_req.id),
        outcome=AuditOutcome.SUCCESS,
        client_ip=request.client.host if request.client else None,
        metadata={
            "report_id": str(report.id),
            "verification_id": report.verification_id,
            "requested_duration_hours": payload.requested_duration_hours,
        },
    )
    db.flush()
    db.refresh(access_req)
    return _serialize_access_request(
        db,
        access_req,
        report_title=report.report_title,
        verification_id=report.verification_id,
    )


@router.get(
    "/access-requests",
    response_model=list[AccessRequestEnrichedOut],
    responses={401: {"model": ErrorEnvelope}},
    summary="List consent access requests scoped to authenticated caller",
)
def list_access_requests(
    current_user: CurrentUser,
    db: DbSession,
) -> list[AccessRequestEnrichedOut]:
    stmt = (
        select(AccessRequest)
        .options(
            joinedload(AccessRequest.patient),
            joinedload(AccessRequest.report),
        )
        .order_by(AccessRequest.created_at.desc())
    )
    role = current_user.primary_role
    if role == UserRoleType.PATIENT.value:
        stmt = stmt.where(AccessRequest.patient_user_id == current_user.user_id)
    elif role == UserRoleType.DOCTOR.value:
        stmt = stmt.where(AccessRequest.requester_doctor_id == current_user.user_id)
    elif role != UserRoleType.SUPER_ADMIN.value:
        return []

    rows = db.scalars(stmt).unique().all()
    return [_serialize_access_request(db, r) for r in rows]


@router.post(
    "/access-requests/{request_id}/approve",
    response_model=SharingGrantEnrichedOut,
    responses={
        401: {"model": ErrorEnvelope},
        403: {"model": ErrorEnvelope},
        404: {"model": ErrorEnvelope},
        409: {"model": ErrorEnvelope},
    },
    summary="Patient approves a doctor access request and issues a time-limited grant",
)
def approve_access_request(
    request_id: UUID,
    patient_user: PatientUser,
    db: DbSession,
    request: Request,
) -> SharingGrantEnrichedOut:
    req = db.scalar(
        select(AccessRequest)
        .options(joinedload(AccessRequest.report))
        .where(
            AccessRequest.id == request_id,
            AccessRequest.patient_user_id == patient_user.user_id,
        )
    )
    if req is None:
        raise NotFoundError(
            code="ACCESS_REQUEST_NOT_FOUND",
            message="Access request was not found for your patient account.",
        )
    if req.status != AccessRequestStatus.PENDING:
        raise ConflictError(
            code="ACCESS_REQUEST_ALREADY_DECIDED",
            message=f"Access request is already {req.status.value}.",
        )
    if req.report_id is None:
        raise ValidationDomainError(
            code="REPORT_REQUIRED_FOR_APPROVAL",
            message="Access request must specify a valid medical report.",
        )

    now = datetime.now(UTC)
    existing_active = db.scalars(
        select(SharingGrant).where(
            SharingGrant.report_id == req.report_id,
            SharingGrant.patient_user_id == patient_user.user_id,
            SharingGrant.grantee_user_id == req.requester_doctor_id,
            SharingGrant.status == SharingGrantStatus.ACTIVE,
        )
    ).all()
    for prior in existing_active:
        prior.status = SharingGrantStatus.REVOKED
        prior.revoked_at = now

    grant = SharingGrant(
        report_id=req.report_id,
        patient_user_id=patient_user.user_id,
        grantee_user_id=req.requester_doctor_id,
        source_access_request_id=req.id,
        grant_type=SharingGrantType.DOCTOR_CONSENT,
        can_view=True,
        can_download=True,
        status=SharingGrantStatus.ACTIVE,
        valid_from=now,
        expires_at=now + timedelta(hours=req.requested_duration_hours),
    )
    db.add(grant)

    req.status = AccessRequestStatus.APPROVED
    req.responded_at = now

    report_title = req.report.report_title if req.report else "Medical Report"
    db.add(
        Notification(
            recipient_user_id=req.requester_doctor_id,
            category=NotificationCategory.CONSENT,
            title="Patient approved report access",
            body=(
                f"{patient_user.full_name} approved access to '{report_title}' for "
                f"{req.requested_duration_hours} hours."
            ),
            resource_type="access_request",
            resource_id=req.id,
        )
    )
    record_audit_event(
        db,
        actor_user_id=patient_user.user_id,
        actor_role=patient_user.primary_role,
        action="ACCESS_REQUEST_APPROVED",
        resource_type="access_request",
        resource_id=str(req.id),
        outcome=AuditOutcome.SUCCESS,
        client_ip=request.client.host if request.client else None,
        metadata={
            "doctor_user_id": str(req.requester_doctor_id),
            "report_id": str(req.report_id),
            "duration_hours": req.requested_duration_hours,
        },
    )
    db.flush()
    db.refresh(grant)
    return _serialize_sharing_grant(db, grant)


@router.post(
    "/access-requests/{request_id}/reject",
    response_model=AccessRequestEnrichedOut,
    responses={
        401: {"model": ErrorEnvelope},
        403: {"model": ErrorEnvelope},
        404: {"model": ErrorEnvelope},
        409: {"model": ErrorEnvelope},
    },
    summary="Patient rejects a pending doctor access request",
)
def reject_access_request(
    request_id: UUID,
    patient_user: PatientUser,
    db: DbSession,
    request: Request,
) -> AccessRequestEnrichedOut:
    req = db.scalar(
        select(AccessRequest)
        .options(joinedload(AccessRequest.patient), joinedload(AccessRequest.report))
        .where(
            AccessRequest.id == request_id,
            AccessRequest.patient_user_id == patient_user.user_id,
        )
    )
    if req is None:
        raise NotFoundError(
            code="ACCESS_REQUEST_NOT_FOUND",
            message="Access request was not found for your patient account.",
        )
    if req.status != AccessRequestStatus.PENDING:
        raise ConflictError(
            code="ACCESS_REQUEST_ALREADY_DECIDED",
            message=f"Access request is already {req.status.value}.",
        )

    req.status = AccessRequestStatus.REJECTED
    req.responded_at = datetime.now(UTC)

    db.add(
        Notification(
            recipient_user_id=req.requester_doctor_id,
            category=NotificationCategory.CONSENT,
            title="Report access request declined",
            body=f"{patient_user.full_name} declined your report access request.",
            resource_type="access_request",
            resource_id=req.id,
        )
    )
    record_audit_event(
        db,
        actor_user_id=patient_user.user_id,
        actor_role=patient_user.primary_role,
        action="ACCESS_REQUEST_REJECTED",
        resource_type="access_request",
        resource_id=str(req.id),
        outcome=AuditOutcome.SUCCESS,
        client_ip=request.client.host if request.client else None,
        metadata={"doctor_user_id": str(req.requester_doctor_id)},
    )
    db.flush()
    return _serialize_access_request(db, req)


@router.post(
    "/shares",
    response_model=SharingGrantEnrichedOut,
    status_code=status.HTTP_201_CREATED,
    responses={
        401: {"model": ErrorEnvelope},
        403: {"model": ErrorEnvelope},
        404: {"model": ErrorEnvelope},
        409: {"model": ErrorEnvelope},
        422: {"model": ErrorEnvelope},
    },
    summary="Patient grants time-limited access to a verified doctor",
)
def create_sharing_grant(
    payload: DoctorShareGrantCreateRequest,
    patient_user: PatientUser,
    db: DbSession,
    request: Request,
) -> SharingGrantEnrichedOut:
    report = db.scalar(
        select(MedicalReport).where(
            MedicalReport.id == payload.report_id,
            MedicalReport.patient_user_id == patient_user.user_id,
        )
    )
    if report is None:
        raise NotFoundError(
            code="REPORT_NOT_FOUND",
            message="Medical report was not found in your patient vault.",
        )
    if report.lifecycle_status == ReportLifecycleStatus.REVOKED:
        raise ConflictError(
            code="REPORT_REVOKED",
            message="Cannot share a medical report that has been revoked.",
        )

    doc = db.scalar(
        select(DoctorProfile)
        .options(joinedload(DoctorProfile.user))
        .where(DoctorProfile.user_id == payload.doctor_user_id)
    )
    if doc is None or doc.verification_status != DoctorVerificationStatus.VERIFIED:
        raise ValidationDomainError(
            code="DOCTOR_NOT_VERIFIED",
            message="Reports can only be shared with administrator-verified doctors.",
        )

    now = datetime.now(UTC)
    existing_active = db.scalars(
        select(SharingGrant).where(
            SharingGrant.report_id == report.id,
            SharingGrant.patient_user_id == patient_user.user_id,
            SharingGrant.grantee_user_id == payload.doctor_user_id,
            SharingGrant.status == SharingGrantStatus.ACTIVE,
        )
    ).all()
    for prior in existing_active:
        prior.status = SharingGrantStatus.REVOKED
        prior.revoked_at = now

    grant = SharingGrant(
        report_id=report.id,
        patient_user_id=patient_user.user_id,
        grantee_user_id=payload.doctor_user_id,
        grant_type=SharingGrantType.DOCTOR_CONSENT,
        can_view=True,
        can_download=payload.can_download,
        max_views=payload.max_views,
        status=SharingGrantStatus.ACTIVE,
        valid_from=now,
        expires_at=now + timedelta(hours=payload.duration_hours),
    )
    db.add(grant)
    db.flush()

    db.add(
        Notification(
            recipient_user_id=payload.doctor_user_id,
            category=NotificationCategory.CONSENT,
            title="New patient report shared with you",
            body=(
                f"{patient_user.full_name} shared '{report.report_title}' "
                f"({report.verification_id}) for {payload.duration_hours} hours."
            ),
            resource_type="sharing_grant",
            resource_id=grant.id,
        )
    )
    record_audit_event(
        db,
        actor_user_id=patient_user.user_id,
        actor_role=patient_user.primary_role,
        action="SHARING_GRANT_CREATED",
        resource_type="sharing_grant",
        resource_id=str(grant.id),
        outcome=AuditOutcome.SUCCESS,
        client_ip=request.client.host if request.client else None,
        metadata={
            "report_id": str(report.id),
            "doctor_user_id": str(payload.doctor_user_id),
            "duration_hours": payload.duration_hours,
            "can_download": payload.can_download,
        },
    )
    db.flush()
    db.refresh(grant)
    return _serialize_sharing_grant(
        db,
        grant,
        report_title=report.report_title,
        verification_id=report.verification_id,
    )


@router.get(
    "/shares",
    response_model=list[SharingGrantEnrichedOut],
    responses={401: {"model": ErrorEnvelope}},
    summary="List time-limited sharing grants scoped to authenticated caller",
)
def list_sharing_grants(
    current_user: CurrentUser,
    db: DbSession,
) -> list[SharingGrantEnrichedOut]:
    stmt = (
        select(SharingGrant)
        .options(
            joinedload(SharingGrant.report),
            joinedload(SharingGrant.patient),
            joinedload(SharingGrant.grantee),
        )
        .order_by(SharingGrant.created_at.desc())
    )
    role = current_user.primary_role
    if role == UserRoleType.PATIENT.value:
        stmt = stmt.where(SharingGrant.patient_user_id == current_user.user_id)
    elif role == UserRoleType.DOCTOR.value:
        stmt = stmt.where(SharingGrant.grantee_user_id == current_user.user_id)
    elif role != UserRoleType.SUPER_ADMIN.value:
        return []

    rows = db.scalars(stmt).unique().all()
    return [_serialize_sharing_grant(db, g) for g in rows]


@router.post(
    "/shares/{grant_id}/revoke",
    response_model=MessageResponse,
    responses={
        401: {"model": ErrorEnvelope},
        403: {"model": ErrorEnvelope},
        404: {"model": ErrorEnvelope},
        409: {"model": ErrorEnvelope},
    },
    summary="Patient revokes an active doctor sharing grant immediately",
)
def revoke_sharing_grant(
    grant_id: UUID,
    patient_user: PatientUser,
    db: DbSession,
    request: Request,
) -> MessageResponse:
    grant = db.scalar(
        select(SharingGrant)
        .options(joinedload(SharingGrant.report))
        .where(
            SharingGrant.id == grant_id,
            SharingGrant.patient_user_id == patient_user.user_id,
        )
    )
    if grant is None:
        raise NotFoundError(
            code="SHARING_GRANT_NOT_FOUND",
            message="Sharing grant was not found for your patient account.",
        )
    if grant.status == SharingGrantStatus.REVOKED:
        raise ConflictError(
            code="SHARING_GRANT_ALREADY_REVOKED",
            message="This sharing grant has already been revoked.",
        )

    now = datetime.now(UTC)
    grant.status = SharingGrantStatus.REVOKED
    grant.revoked_at = now

    if grant.grantee_user_id is not None:
        title = grant.report.report_title if grant.report else "medical report"
        db.add(
            Notification(
                recipient_user_id=grant.grantee_user_id,
                category=NotificationCategory.CONSENT,
                title="Patient revoked report access",
                body=f"{patient_user.full_name} revoked your consent access to '{title}'.",
                resource_type="sharing_grant",
                resource_id=grant.id,
            )
        )

    record_audit_event(
        db,
        actor_user_id=patient_user.user_id,
        actor_role=patient_user.primary_role,
        action="SHARING_GRANT_REVOKED",
        resource_type="sharing_grant",
        resource_id=str(grant.id),
        outcome=AuditOutcome.SUCCESS,
        client_ip=request.client.host if request.client else None,
        metadata={
            "report_id": str(grant.report_id),
            "grantee_user_id": str(grant.grantee_user_id) if grant.grantee_user_id else None,
        },
    )
    db.flush()
    return MessageResponse(
        status="revoked",
        message="Access revoked. Future API views and downloads for this grant are blocked.",
    )


@router.get(
    "/shares/token/{token}",
    response_model=MessageResponse,
    responses={501: {"model": ErrorEnvelope}},
    summary="Resolve token-based share grant (Disabled until Phase 7)",
)
def resolve_share_token(token: str) -> MessageResponse:
    """Public share link resolution remains disabled until Phase 7 consent links."""
    raise NotImplementedPhaseError(
        code="SHARING_LINKS_NOT_ENABLED",
        message="Public report sharing links are disabled until Phase 7 consent enforcement.",
    )
