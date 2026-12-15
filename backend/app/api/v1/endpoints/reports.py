"""Medical report encrypted issuance, retrieval, versioning, and revocation endpoints."""

from __future__ import annotations

import math
import re
from datetime import UTC, date, datetime
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, File, Form, Query, Request, Response, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.orm import joinedload

from app.api.dependencies import AppSettings, CurrentUser, DbSession, InstitutionUser
from app.core.crypto import decrypt_document_bytes, encrypt_document_bytes
from app.core.exceptions import (
    ConflictError,
    NotFoundError,
    PermissionDeniedError,
    ValidationDomainError,
)
from app.core.logging import correlation_id_ctx
from app.integrations.supabase.storage import (
    SupabaseStorageClient,
    build_medical_report_object_path,
)
from app.models.enums import (
    AnchorStatus,
    AuditOutcome,
    DoctorVerificationStatus,
    InstitutionApprovalStatus,
    MembershipStatus,
    NotificationCategory,
    PatientAssociationStatus,
    ReportAccessEventType,
    ReportLifecycleStatus,
    ReportRequestStatus,
    SharingGrantStatus,
    SharingGrantType,
    UserRoleType,
    VersionStatus,
)
from app.models.identity import DoctorProfile, Profile
from app.models.institutions import Institution, InstitutionMembership, PatientAssociation
from app.models.monitoring import Notification
from app.models.reports import MedicalReport, ReportAccessEvent, ReportRequest, ReportVersion
from app.models.sharing import SharingGrant
from app.schemas.common import ErrorEnvelope, PaginatedResponse, PaginationMeta
from app.schemas.domain import ReportVersionOut
from app.schemas.sprint2 import MedicalReportDetailOut, ReportRevokeRequest
from app.services.audit_service import record_audit_event
from app.services.report_service import (
    authorize_report_document_access,
    authorize_report_metadata_read,
    generate_verification_id,
    load_report_with_relations,
    serialize_medical_report_detail,
)

router = APIRouter(prefix="/reports", tags=["reports"])

MAX_PLAINTEXT_REPORT_BYTES = 10 * 1024 * 1024  # 10 MiB plaintext
ALLOWED_REPORT_MIMES = {
    "application/pdf",
    "image/png",
    "image/jpeg",
}


def _detect_and_validate_document(
    content: bytes,
    filename: str | None,
    declared_mime: str | None,
) -> tuple[str, str]:
    """Validate file size, magic bytes, and filename; return safe (filename, mime_type)."""
    if not content:
        raise ValidationDomainError(
            code="EMPTY_DOCUMENT",
            message="Uploaded medical report file cannot be empty.",
        )
    if len(content) > MAX_PLAINTEXT_REPORT_BYTES:
        raise ValidationDomainError(
            code="FILE_TOO_LARGE",
            message="Medical report file must not exceed 10 MiB.",
        )

    detected_mime: str | None = None
    if content.startswith(b"%PDF-"):
        detected_mime = "application/pdf"
    elif content.startswith(b"\x89PNG\r\n\x1a\n"):
        detected_mime = "image/png"
    elif content.startswith(b"\xff\xd8\xff"):
        detected_mime = "image/jpeg"

    if detected_mime is None:
        raise ValidationDomainError(
            code="UNSUPPORTED_FILE_TYPE",
            message="Only valid PDF, PNG, or JPEG medical report documents are supported.",
        )

    if declared_mime and declared_mime.lower() in ALLOWED_REPORT_MIMES:
        if declared_mime.lower() != detected_mime:
            raise ValidationDomainError(
                code="MIME_SIGNATURE_MISMATCH",
                message="Uploaded file header does not match declared document MIME type.",
            )

    clean_name = re.sub(r"[^A-Za-z0-9._-]+", "_", (filename or "medical-report").strip())
    clean_name = clean_name.strip("._") or "medical-report"
    expected_ext = {
        "application/pdf": ".pdf",
        "image/png": ".png",
        "image/jpeg": ".jpg",
    }[detected_mime]
    if not clean_name.lower().endswith(expected_ext):
        if detected_mime == "image/jpeg" and clean_name.lower().endswith(".jpeg"):
            pass
        else:
            clean_name = f"{clean_name}{expected_ext}"
    return clean_name[:200], detected_mime


def _require_approved_caller_institution(
    db: DbSession,
    institution_user: InstitutionUser,
) -> Institution:
    membership = db.scalar(
        select(InstitutionMembership)
        .options(joinedload(InstitutionMembership.institution))
        .where(
            InstitutionMembership.user_id == institution_user.user_id,
            InstitutionMembership.status == MembershipStatus.ACTIVE,
        )
    )
    if membership is None or membership.institution is None:
        raise NotFoundError(
            code="INSTITUTION_MEMBERSHIP_NOT_FOUND",
            message="No active institution membership was found for this account.",
        )
    if membership.institution.approval_status != InstitutionApprovalStatus.APPROVED:
        raise PermissionDeniedError(
            code="INSTITUTION_NOT_APPROVED",
            message=(
                "Your healthcare institution must be approved by an administrator before "
                "issuing or modifying medical reports."
            ),
        )
    return membership.institution


@router.get(
    "",
    response_model=PaginatedResponse[MedicalReportDetailOut],
    responses={401: {"model": ErrorEnvelope}},
    summary="List authorized medical reports for current user scope",
)
def list_reports(
    current_user: CurrentUser,
    db: DbSession,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> PaginatedResponse[MedicalReportDetailOut]:
    base = (
        select(MedicalReport)
        .options(
            joinedload(MedicalReport.patient).joinedload(Profile.patient_profile),
            joinedload(MedicalReport.institution),
            joinedload(MedicalReport.versions),
        )
    )
    count_stmt = select(func.count(MedicalReport.id))
    grant_map: dict[UUID, SharingGrant] = {}

    role = current_user.primary_role
    if role == UserRoleType.PATIENT.value:
        base = base.where(MedicalReport.patient_user_id == current_user.user_id)
        count_stmt = count_stmt.where(MedicalReport.patient_user_id == current_user.user_id)
    elif role in {UserRoleType.INSTITUTION_ADMIN.value, UserRoleType.INSTITUTION_STAFF.value}:
        inst_id = current_user.institution_id
        if inst_id is None:
            return PaginatedResponse(
                items=[],
                pagination=PaginationMeta(
                    page=page, page_size=page_size, total_items=0, total_pages=0
                ),
            )
        base = base.where(MedicalReport.institution_id == inst_id)
        count_stmt = count_stmt.where(MedicalReport.institution_id == inst_id)
    elif role == UserRoleType.DOCTOR.value:
        doc = db.scalar(
            select(DoctorProfile).where(DoctorProfile.user_id == current_user.user_id)
        )
        if doc is None or doc.verification_status != DoctorVerificationStatus.VERIFIED:
            return PaginatedResponse(
                items=[],
                pagination=PaginationMeta(
                    page=page, page_size=page_size, total_items=0, total_pages=0
                ),
            )
        now = datetime.now(UTC)
        grants = db.scalars(
            select(SharingGrant).where(
                SharingGrant.grantee_user_id == current_user.user_id,
                SharingGrant.grant_type == SharingGrantType.DOCTOR_CONSENT,
                SharingGrant.status == SharingGrantStatus.ACTIVE,
                SharingGrant.revoked_at.is_(None),
                SharingGrant.expires_at > now,
            )
        ).all()
        grant_map = {g.report_id: g for g in grants if g.can_view}
        if not grant_map:
            return PaginatedResponse(
                items=[],
                pagination=PaginationMeta(
                    page=page, page_size=page_size, total_items=0, total_pages=0
                ),
            )
        report_ids = list(grant_map.keys())
        base = base.where(MedicalReport.id.in_(report_ids))
        count_stmt = count_stmt.where(MedicalReport.id.in_(report_ids))
    elif role != UserRoleType.SUPER_ADMIN.value:
        return PaginatedResponse(
            items=[],
            pagination=PaginationMeta(
                page=page, page_size=page_size, total_items=0, total_pages=0
            ),
        )

    total_items = int(db.scalar(count_stmt) or 0)
    total_pages = math.ceil(total_items / page_size) if total_items else 0
    rows = (
        db.scalars(
            base.order_by(MedicalReport.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .unique()
        .all()
    )

    items: list[MedicalReportDetailOut] = []
    for row in rows:
        grant = grant_map.get(row.id)
        can_dl = (
            False
            if role == UserRoleType.SUPER_ADMIN.value
            else (bool(grant.can_download) if grant is not None else True)
        )
        items.append(
            serialize_medical_report_detail(
                db,
                row,
                can_download=can_dl,
                grant_expires_at=grant.expires_at if grant else None,
            )
        )

    return PaginatedResponse(
        items=items,
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total_items=total_items,
            total_pages=total_pages,
        ),
    )


@router.post(
    "",
    response_model=MedicalReportDetailOut,
    status_code=status.HTTP_201_CREATED,
    responses={
        401: {"model": ErrorEnvelope},
        403: {"model": ErrorEnvelope},
        404: {"model": ErrorEnvelope},
        409: {"model": ErrorEnvelope},
        422: {"model": ErrorEnvelope},
        503: {"model": ErrorEnvelope},
    },
    summary="Encrypt, upload to private storage, and issue a medical report",
)
async def issue_report(
    institution_user: InstitutionUser,
    db: DbSession,
    settings: AppSettings,
    request: Request,
    patient_user_id: Annotated[UUID, Form(...)],
    report_title: Annotated[str, Form(...)],
    report_category: Annotated[str, Form(...)],
    report_date: Annotated[date, Form(...)],
    file: Annotated[UploadFile, File(...)],
    reference_number: Annotated[str | None, Form()] = None,
    report_request_id: Annotated[UUID | None, Form()] = None,
    correction_note: Annotated[str | None, Form()] = None,
) -> MedicalReportDetailOut:
    inst = _require_approved_caller_institution(db, institution_user)

    clean_title = report_title.strip()
    clean_category = report_category.strip()
    if len(clean_title) < 2 or len(clean_title) > 255:
        raise ValidationDomainError(
            code="INVALID_REPORT_TITLE",
            message="Report title must be between 2 and 255 characters.",
        )
    if len(clean_category) < 2 or len(clean_category) > 80:
        raise ValidationDomainError(
            code="INVALID_REPORT_CATEGORY",
            message="Report category must be between 2 and 80 characters.",
        )

    linked_request: ReportRequest | None = None
    if report_request_id is not None:
        linked_request = db.scalar(
            select(ReportRequest).where(
                ReportRequest.id == report_request_id,
                ReportRequest.institution_id == inst.id,
            )
        )
        if linked_request is None:
            raise NotFoundError(
                code="REPORT_REQUEST_NOT_FOUND",
                message="Target report request was not found for this institution.",
            )
        if linked_request.patient_user_id != patient_user_id:
            raise ValidationDomainError(
                code="REQUEST_PATIENT_MISMATCH",
                message="Selected patient does not match the patient who submitted this request.",
            )
        if linked_request.status in {
            ReportRequestStatus.FULFILLED,
            ReportRequestStatus.REJECTED,
        }:
            raise ConflictError(
                code="REPORT_REQUEST_CLOSED",
                message=f"Report request is already {linked_request.status.value}.",
            )

    association = db.scalar(
        select(PatientAssociation).where(
            PatientAssociation.institution_id == inst.id,
            PatientAssociation.patient_user_id == patient_user_id,
            PatientAssociation.status == PatientAssociationStatus.ACTIVE,
        )
    )
    if association is None:
        raise ValidationDomainError(
            code="PATIENT_ASSOCIATION_REQUIRED",
            message=(
                "Patient association must be verified by your institution before issuing a report."
            ),
        )

    plaintext = await file.read()
    safe_filename, detected_mime = _detect_and_validate_document(
        plaintext, file.filename, file.content_type
    )
    bundle = encrypt_document_bytes(plaintext, settings, key_version=1)

    report_id = uuid4()
    version_id = uuid4()
    verification_id = generate_verification_id(db)
    storage_bucket = settings.supabase_reports_bucket
    object_path = build_medical_report_object_path(inst.id, report_id, 1, version_id)
    storage_client = SupabaseStorageClient(settings)

    storage_client.upload_object(
        storage_bucket,
        object_path,
        bundle.encrypted_bytes,
        content_type="application/octet-stream",
    )

    try:
        report = MedicalReport(
            id=report_id,
            verification_id=verification_id,
            patient_user_id=patient_user_id,
            institution_id=inst.id,
            issued_by_user_id=institution_user.user_id,
            report_category=clean_category,
            report_title=clean_title,
            reference_number=reference_number.strip() if reference_number else None,
            report_date=report_date,
            current_version_id=None,
            lifecycle_status=ReportLifecycleStatus.ACTIVE,
        )
        db.add(report)
        db.flush()

        version = ReportVersion(
            id=version_id,
            report_id=report.id,
            version_number=1,
            storage_bucket=storage_bucket,
            storage_object_path=object_path,
            original_filename=safe_filename,
            mime_type=detected_mime,
            file_size_bytes=len(plaintext),
            document_sha256=bundle.document_sha256,
            commitment_salt_hex=bundle.commitment_salt_hex,
            onchain_commitment_hex=bundle.onchain_commitment_hex,
            wrapped_dek_b64=bundle.wrapped_dek_b64,
            encryption_iv_b64=bundle.encryption_iv_b64,
            encryption_tag_b64=bundle.encryption_tag_b64,
            key_version=bundle.key_version,
            anchor_status=AnchorStatus.PENDING,
            version_status=VersionStatus.ACTIVE,
            correction_note=correction_note.strip() if correction_note else None,
            created_by_user_id=institution_user.user_id,
        )
        db.add(version)
        db.flush()

        report.current_version_id = version.id

        if linked_request is not None:
            linked_request.linked_report_id = report.id
            linked_request.status = ReportRequestStatus.FULFILLED
            linked_request.handled_by_user_id = institution_user.user_id
            linked_request.handled_at = datetime.now(UTC)
            linked_request.status_note = (
                linked_request.status_note
                or f"Fulfilled with report verification ID {report.verification_id}."
            )

        db.add(
            Notification(
                recipient_user_id=patient_user_id,
                category=NotificationCategory.REPORT,
                title="New medical report issued",
                body=(
                    f"{inst.name} issued '{clean_title}' "
                    f"(Verification ID: {report.verification_id})."
                ),
                resource_type="medical_report",
                resource_id=report.id,
            )
        )
        record_audit_event(
            db,
            actor_user_id=institution_user.user_id,
            actor_role=institution_user.primary_role,
            action="MEDICAL_REPORT_ISSUED",
            resource_type="medical_report",
            resource_id=str(report.id),
            outcome=AuditOutcome.SUCCESS,
            client_ip=request.client.host if request.client else None,
            metadata={
                "verification_id": report.verification_id,
                "institution_id": str(inst.id),
                "patient_user_id": str(patient_user_id),
                "version_number": 1,
                "document_sha256": bundle.document_sha256,
                "report_request_id": str(linked_request.id) if linked_request else None,
            },
        )
        db.flush()
    except Exception:
        try:
            storage_client.delete_object(storage_bucket, object_path)
        except Exception:
            pass
        raise

    loaded = load_report_with_relations(db, report.id)
    return serialize_medical_report_detail(db, loaded)


@router.get(
    "/{report_id}",
    response_model=MedicalReportDetailOut,
    responses={
        401: {"model": ErrorEnvelope},
        403: {"model": ErrorEnvelope},
        404: {"model": ErrorEnvelope},
    },
    summary="Retrieve authorized medical report metadata and immutable version history",
)
def get_report(
    report_id: UUID,
    current_user: CurrentUser,
    db: DbSession,
) -> MedicalReportDetailOut:
    report = load_report_with_relations(db, report_id)
    can_download, grant_expires_at = authorize_report_metadata_read(db, report, current_user)
    return serialize_medical_report_detail(
        db,
        report,
        can_download=can_download,
        grant_expires_at=grant_expires_at,
    )


@router.get(
    "/{report_id}/versions",
    response_model=list[ReportVersionOut],
    responses={
        401: {"model": ErrorEnvelope},
        403: {"model": ErrorEnvelope},
        404: {"model": ErrorEnvelope},
    },
    summary="List immutable versions for an authorized medical report",
)
def list_report_versions(
    report_id: UUID,
    current_user: CurrentUser,
    db: DbSession,
) -> list[ReportVersionOut]:
    report = load_report_with_relations(db, report_id)
    authorize_report_metadata_read(db, report, current_user)
    versions = sorted(report.versions, key=lambda v: v.version_number)
    return [ReportVersionOut.model_validate(v) for v in versions]


@router.get(
    "/{report_id}/document",
    responses={
        200: {"description": "Decrypted medical report binary document"},
        401: {"model": ErrorEnvelope},
        403: {"model": ErrorEnvelope},
        404: {"model": ErrorEnvelope},
        409: {"model": ErrorEnvelope},
    },
    summary="Decrypt and stream/download an authorized medical report document",
)
def retrieve_report_document(
    report_id: UUID,
    current_user: CurrentUser,
    db: DbSession,
    settings: AppSettings,
    request: Request,
    download: bool = False,
    version_id: UUID | None = None,
) -> Response:
    report = load_report_with_relations(db, report_id)
    active_grant, inst_id = authorize_report_document_access(
        db, report, current_user, is_download=download
    )

    if report.lifecycle_status == ReportLifecycleStatus.REVOKED and (
        current_user.primary_role == UserRoleType.DOCTOR.value
    ):
        raise PermissionDeniedError(
            code="REPORT_REVOKED",
            message="This medical report has been revoked by the issuing healthcare institution.",
        )

    target_version: ReportVersion | None = None
    if version_id is not None:
        target_version = next((v for v in report.versions if v.id == version_id), None)
    elif report.current_version_id is not None:
        target_version = next(
            (v for v in report.versions if v.id == report.current_version_id), None
        )
    elif report.versions:
        target_version = sorted(report.versions, key=lambda v: v.version_number)[-1]

    if target_version is None:
        raise NotFoundError(
            code="REPORT_VERSION_NOT_FOUND",
            message="No encrypted document version exists for this medical report.",
        )

    storage_client = SupabaseStorageClient(settings)
    encrypted_bytes = storage_client.download_object(
        target_version.storage_bucket,
        target_version.storage_object_path,
    )
    plaintext = decrypt_document_bytes(
        encrypted_bytes,
        wrapped_dek_b64=target_version.wrapped_dek_b64,
        encryption_iv_b64=target_version.encryption_iv_b64,
        encryption_tag_b64=target_version.encryption_tag_b64,
        expected_sha256=target_version.document_sha256,
        settings=settings,
    )

    if active_grant is not None:
        active_grant.view_count = int(active_grant.view_count) + 1

    event_type = ReportAccessEventType.DOWNLOAD if download else ReportAccessEventType.VIEW
    db.add(
        ReportAccessEvent(
            report_id=report.id,
            actor_user_id=current_user.user_id,
            actor_role=current_user.primary_role,
            institution_id=inst_id,
            event_type=event_type,
            correlation_id=correlation_id_ctx.get(),
        )
    )
    record_audit_event(
        db,
        actor_user_id=current_user.user_id,
        actor_role=current_user.primary_role,
        action=f"MEDICAL_REPORT_{event_type.value}",
        resource_type="medical_report",
        resource_id=str(report.id),
        outcome=AuditOutcome.SUCCESS,
        client_ip=request.client.host if request.client else None,
        metadata={
            "verification_id": report.verification_id,
            "version_id": str(target_version.id),
            "version_number": target_version.version_number,
        },
    )
    db.flush()

    disposition = "attachment" if download else "inline"
    safe_dl_name = target_version.original_filename.replace('"', "")
    return Response(
        content=plaintext,
        media_type=target_version.mime_type,
        headers={
            "Content-Disposition": f'{disposition}; filename="{safe_dl_name}"',
            "Cache-Control": "no-store, private",
            "X-Content-Type-Options": "nosniff",
            "X-PramaanSetu-Document-Sha256": target_version.document_sha256,
        },
    )


@router.post(
    "/{report_id}/versions",
    response_model=MedicalReportDetailOut,
    status_code=status.HTTP_201_CREATED,
    responses={
        401: {"model": ErrorEnvelope},
        403: {"model": ErrorEnvelope},
        404: {"model": ErrorEnvelope},
        409: {"model": ErrorEnvelope},
        422: {"model": ErrorEnvelope},
    },
    summary="Issue an append-only corrected version of an existing medical report",
)
async def issue_report_version(
    report_id: UUID,
    institution_user: InstitutionUser,
    db: DbSession,
    settings: AppSettings,
    request: Request,
    correction_note: Annotated[str, Form(...)],
    file: Annotated[UploadFile, File(...)],
) -> MedicalReportDetailOut:
    inst = _require_approved_caller_institution(db, institution_user)
    report = load_report_with_relations(db, report_id)
    if report.institution_id != inst.id:
        raise PermissionDeniedError(
            code="INSTITUTION_REPORT_ISOLATION",
            message="Only the issuing institution can publish a corrected report version.",
        )
    if report.lifecycle_status == ReportLifecycleStatus.REVOKED:
        raise ConflictError(
            code="REPORT_REVOKED",
            message="Cannot publish a corrected version for a revoked medical report.",
        )

    note_clean = correction_note.strip()
    if len(note_clean) < 5:
        raise ValidationDomainError(
            code="CORRECTION_NOTE_REQUIRED",
            message="Correction note must be at least 5 characters explaining the new version.",
        )

    plaintext = await file.read()
    safe_filename, detected_mime = _detect_and_validate_document(
        plaintext, file.filename, file.content_type
    )
    bundle = encrypt_document_bytes(plaintext, settings, key_version=1)

    prev_versions = sorted(report.versions, key=lambda v: v.version_number)
    prev_current = prev_versions[-1] if prev_versions else None
    next_version_number = (prev_current.version_number + 1) if prev_current else 1

    new_version_id = uuid4()
    storage_bucket = settings.supabase_reports_bucket
    object_path = build_medical_report_object_path(
        inst.id, report.id, next_version_number, new_version_id
    )
    storage_client = SupabaseStorageClient(settings)
    storage_client.upload_object(
        storage_bucket,
        object_path,
        bundle.encrypted_bytes,
        content_type="application/octet-stream",
    )

    try:
        for existing_v in prev_versions:
            if existing_v.version_status == VersionStatus.ACTIVE:
                existing_v.version_status = VersionStatus.SUPERSEDED

        new_version = ReportVersion(
            id=new_version_id,
            report_id=report.id,
            version_number=next_version_number,
            supersedes_version_id=prev_current.id if prev_current else None,
            storage_bucket=storage_bucket,
            storage_object_path=object_path,
            original_filename=safe_filename,
            mime_type=detected_mime,
            file_size_bytes=len(plaintext),
            document_sha256=bundle.document_sha256,
            commitment_salt_hex=bundle.commitment_salt_hex,
            onchain_commitment_hex=bundle.onchain_commitment_hex,
            wrapped_dek_b64=bundle.wrapped_dek_b64,
            encryption_iv_b64=bundle.encryption_iv_b64,
            encryption_tag_b64=bundle.encryption_tag_b64,
            key_version=bundle.key_version,
            anchor_status=AnchorStatus.PENDING,
            version_status=VersionStatus.ACTIVE,
            correction_note=note_clean,
            created_by_user_id=institution_user.user_id,
        )
        db.add(new_version)
        db.flush()

        report.current_version_id = new_version.id

        db.add(
            Notification(
                recipient_user_id=report.patient_user_id,
                category=NotificationCategory.REPORT,
                title=f"Updated version v{next_version_number} issued",
                body=(
                    f"{inst.name} issued corrected version v{next_version_number} for "
                    f"'{report.report_title}' ({report.verification_id})."
                ),
                resource_type="medical_report",
                resource_id=report.id,
            )
        )
        record_audit_event(
            db,
            actor_user_id=institution_user.user_id,
            actor_role=institution_user.primary_role,
            action="MEDICAL_REPORT_VERSION_ISSUED",
            resource_type="medical_report",
            resource_id=str(report.id),
            outcome=AuditOutcome.SUCCESS,
            client_ip=request.client.host if request.client else None,
            metadata={
                "verification_id": report.verification_id,
                "version_number": next_version_number,
                "supersedes_version_id": str(prev_current.id) if prev_current else None,
                "document_sha256": bundle.document_sha256,
            },
        )
        db.flush()
    except Exception:
        try:
            storage_client.delete_object(storage_bucket, object_path)
        except Exception:
            pass
        raise

    loaded = load_report_with_relations(db, report.id)
    return serialize_medical_report_detail(db, loaded)


@router.post(
    "/{report_id}/revoke",
    response_model=MedicalReportDetailOut,
    responses={
        401: {"model": ErrorEnvelope},
        403: {"model": ErrorEnvelope},
        404: {"model": ErrorEnvelope},
        409: {"model": ErrorEnvelope},
    },
    summary="Revoke an issued medical report with mandatory clinical/administrative reason",
)
def revoke_report(
    report_id: UUID,
    payload: ReportRevokeRequest,
    institution_user: InstitutionUser,
    db: DbSession,
    request: Request,
) -> MedicalReportDetailOut:
    inst = _require_approved_caller_institution(db, institution_user)
    report = load_report_with_relations(db, report_id)
    if report.institution_id != inst.id:
        raise PermissionDeniedError(
            code="INSTITUTION_REPORT_ISOLATION",
            message="Only the issuing institution can revoke this medical report.",
        )
    if report.lifecycle_status == ReportLifecycleStatus.REVOKED:
        raise ConflictError(
            code="REPORT_ALREADY_REVOKED",
            message="This medical report has already been revoked.",
        )

    reason_clean = payload.reason.strip()
    report.lifecycle_status = ReportLifecycleStatus.REVOKED
    report.revoked_at = datetime.now(UTC)
    report.revocation_reason = reason_clean

    for version in report.versions:
        if version.version_status == VersionStatus.ACTIVE:
            version.version_status = VersionStatus.REVOKED

    db.add(
        Notification(
            recipient_user_id=report.patient_user_id,
            category=NotificationCategory.SECURITY,
            title="Medical report revoked",
            body=(
                f"{inst.name} revoked '{report.report_title}' "
                f"({report.verification_id}): {reason_clean}"
            ),
            resource_type="medical_report",
            resource_id=report.id,
        )
    )
    record_audit_event(
        db,
        actor_user_id=institution_user.user_id,
        actor_role=institution_user.primary_role,
        action="MEDICAL_REPORT_REVOKED",
        resource_type="medical_report",
        resource_id=str(report.id),
        outcome=AuditOutcome.SUCCESS,
        client_ip=request.client.host if request.client else None,
        metadata={
            "verification_id": report.verification_id,
            "reason": reason_clean,
        },
    )
    db.flush()
    loaded = load_report_with_relations(db, report.id)
    return serialize_medical_report_detail(db, loaded)
