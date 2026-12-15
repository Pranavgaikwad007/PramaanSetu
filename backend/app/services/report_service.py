"""Shared medical report serialization, authorization, and verification ID helpers."""

from __future__ import annotations

import secrets
from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import NotFoundError, PermissionDeniedError
from app.core.security import AuthenticatedContext
from app.models.enums import (
    DoctorVerificationStatus,
    InstitutionApprovalStatus,
    MembershipStatus,
    SharingGrantStatus,
    SharingGrantType,
    UserRoleType,
)
from app.models.identity import DoctorProfile, PatientProfile, Profile
from app.models.institutions import Institution, InstitutionMembership
from app.models.reports import MedicalReport, ReportVersion
from app.models.sharing import SharingGrant
from app.schemas.domain import ReportVersionOut
from app.schemas.sprint2 import MedicalReportDetailOut

_ALLOWED_ID_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"


def generate_verification_id(db: Session) -> str:
    """Generate a unique human-scannable report verification identifier."""
    year = datetime.now(UTC).year
    for _ in range(10):
        token = "".join(secrets.choice(_ALLOWED_ID_ALPHABET) for _ in range(8))
        candidate = f"PS-{year}-{token[:4]}-{token[4:]}"
        existing = db.scalar(
            select(MedicalReport.id).where(MedicalReport.verification_id == candidate)
        )
        if existing is None:
            return candidate
    raise RuntimeError("Unable to allocate unique report verification identifier.")


def load_report_with_relations(db: Session, report_id: UUID) -> MedicalReport:
    """Fetch MedicalReport with patient, institution, and ordered immutable versions."""
    report = (
        db.scalars(
            select(MedicalReport)
            .execution_options(populate_existing=True)
            .options(
                joinedload(MedicalReport.patient).joinedload(Profile.patient_profile),
                joinedload(MedicalReport.institution),
                joinedload(MedicalReport.versions),
            )
            .where(MedicalReport.id == report_id)
        )
        .unique()
        .first()
    )
    if report is None:
        raise NotFoundError(
            code="REPORT_NOT_FOUND",
            message="Medical report was not found or access is not authorized.",
        )
    return report


def serialize_medical_report_detail(
    db: Session,
    report: MedicalReport,
    *,
    can_download: bool = True,
    grant_expires_at: datetime | None = None,
) -> MedicalReportDetailOut:
    """Serialize report metadata + immutable versions without leaking wrapped keys."""
    patient = report.patient or db.get(Profile, report.patient_user_id)
    inst = report.institution or db.get(Institution, report.institution_id)
    pat_prof = (
        patient.patient_profile
        if patient and patient.patient_profile is not None
        else db.scalar(
            select(PatientProfile).where(PatientProfile.user_id == report.patient_user_id)
        )
    )
    versions = sorted(
        list(report.versions)
        if report.versions is not None
        else list(
            db.scalars(
                select(ReportVersion)
                .where(ReportVersion.report_id == report.id)
                .order_by(ReportVersion.version_number.asc())
            ).all()
        ),
        key=lambda v: v.version_number,
    )
    version_outs = [ReportVersionOut.model_validate(v) for v in versions]
    current_version_out = next(
        (v for v in version_outs if v.id == report.current_version_id),
        version_outs[-1] if version_outs else None,
    )

    return MedicalReportDetailOut(
        id=report.id,
        verification_id=report.verification_id,
        patient_user_id=report.patient_user_id,
        patient_name=patient.full_name if patient else "Patient",
        patient_reference_code=pat_prof.patient_reference_code if pat_prof else None,
        institution_id=report.institution_id,
        institution_name=inst.name if inst else "Healthcare Institution",
        issued_by_user_id=report.issued_by_user_id,
        report_category=report.report_category,
        report_title=report.report_title,
        reference_number=report.reference_number,
        report_date=report.report_date,
        current_version_id=report.current_version_id,
        lifecycle_status=report.lifecycle_status,
        revoked_at=report.revoked_at,
        revocation_reason=report.revocation_reason,
        created_at=report.created_at,
        updated_at=report.updated_at,
        current_version=current_version_out,
        versions=version_outs,
        can_download=can_download,
        grant_expires_at=grant_expires_at,
    )


def find_active_doctor_grant(
    db: Session,
    *,
    report_id: UUID,
    doctor_user_id: UUID,
    now: datetime | None = None,
) -> SharingGrant | None:
    """Return active non-expired doctor consent grant for a specific report, if any."""
    ref_time = now or datetime.now(UTC)
    grants = db.scalars(
        select(SharingGrant)
        .where(
            SharingGrant.report_id == report_id,
            SharingGrant.grantee_user_id == doctor_user_id,
            SharingGrant.grant_type == SharingGrantType.DOCTOR_CONSENT,
            SharingGrant.status == SharingGrantStatus.ACTIVE,
            SharingGrant.revoked_at.is_(None),
        )
        .order_by(SharingGrant.expires_at.desc())
    ).all()
    for grant in grants:
        expires_at = grant.expires_at
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=UTC)
        if expires_at <= ref_time:
            continue
        if grant.max_views is not None and grant.view_count >= grant.max_views:
            continue
        return grant
    return None


def authorize_report_metadata_read(
    db: Session,
    report: MedicalReport,
    current_user: AuthenticatedContext,
) -> tuple[bool, datetime | None]:
    """Verify caller may read report metadata; returns (can_download, grant_expires_at)."""
    role = current_user.primary_role
    if role == UserRoleType.SUPER_ADMIN.value:
        return False, None

    if role == UserRoleType.PATIENT.value:
        if report.patient_user_id == current_user.user_id:
            return True, None
        raise PermissionDeniedError(
            code="REPORT_ACCESS_DENIED",
            message="You can only view medical reports belonging to your own account.",
        )

    if role in {UserRoleType.INSTITUTION_ADMIN.value, UserRoleType.INSTITUTION_STAFF.value}:
        membership = db.scalar(
            select(InstitutionMembership)
            .options(joinedload(InstitutionMembership.institution))
            .where(
                InstitutionMembership.user_id == current_user.user_id,
                InstitutionMembership.institution_id == report.institution_id,
                InstitutionMembership.status == MembershipStatus.ACTIVE,
            )
        )
        if membership is None or membership.institution is None:
            raise PermissionDeniedError(
                code="INSTITUTION_REPORT_ISOLATION",
                message="Institutions can only access medical reports they issued.",
            )
        return True, None

    if role == UserRoleType.DOCTOR.value:
        doc = db.scalar(
            select(DoctorProfile).where(DoctorProfile.user_id == current_user.user_id)
        )
        if doc is None or doc.verification_status != DoctorVerificationStatus.VERIFIED:
            raise PermissionDeniedError(
                code="DOCTOR_NOT_VERIFIED",
                message="Your medical credentials must be verified before viewing reports.",
            )
        grant = find_active_doctor_grant(
            db,
            report_id=report.id,
            doctor_user_id=current_user.user_id,
        )
        if grant is None or not grant.can_view:
            raise PermissionDeniedError(
                code="DOCTOR_CONSENT_REQUIRED",
                message="Active patient consent is required to access this medical report.",
            )
        return bool(grant.can_download), grant.expires_at

    raise PermissionDeniedError(
        code="REPORT_ACCESS_DENIED",
        message="You are not authorized to access this medical report.",
    )


def authorize_report_document_access(
    db: Session,
    report: MedicalReport,
    current_user: AuthenticatedContext,
    *,
    is_download: bool,
) -> tuple[SharingGrant | None, UUID]:
    """Enforce strict binary document view/download rules before decrypting from storage."""
    role = current_user.primary_role
    if role == UserRoleType.SUPER_ADMIN.value:
        raise PermissionDeniedError(
            code="ADMIN_CLINICAL_CONTENT_RESTRICTED",
            message=(
                "System administrators can audit metadata and access logs, but cannot open "
                "or download confidential clinical report files."
            ),
        )

    if role == UserRoleType.PATIENT.value:
        if report.patient_user_id != current_user.user_id:
            raise PermissionDeniedError(
                code="REPORT_ACCESS_DENIED",
                message="You can only access medical report files belonging to your own account.",
            )
        return None, report.institution_id

    if role in {UserRoleType.INSTITUTION_ADMIN.value, UserRoleType.INSTITUTION_STAFF.value}:
        membership = db.scalar(
            select(InstitutionMembership)
            .options(joinedload(InstitutionMembership.institution))
            .where(
                InstitutionMembership.user_id == current_user.user_id,
                InstitutionMembership.institution_id == report.institution_id,
                InstitutionMembership.status == MembershipStatus.ACTIVE,
            )
        )
        if (
            membership is None
            or membership.institution is None
            or membership.institution.approval_status != InstitutionApprovalStatus.APPROVED
        ):
            raise PermissionDeniedError(
                code="INSTITUTION_REPORT_ISOLATION",
                message="Only the approved issuing institution may retrieve this report file.",
            )
        return None, report.institution_id

    if role == UserRoleType.DOCTOR.value:
        doc = db.scalar(
            select(DoctorProfile).where(DoctorProfile.user_id == current_user.user_id)
        )
        if doc is None or doc.verification_status != DoctorVerificationStatus.VERIFIED:
            raise PermissionDeniedError(
                code="DOCTOR_NOT_VERIFIED",
                message="Only verified doctors with patient consent may open medical reports.",
            )
        grant = find_active_doctor_grant(
            db,
            report_id=report.id,
            doctor_user_id=current_user.user_id,
        )
        if grant is None or not grant.can_view:
            raise PermissionDeniedError(
                code="DOCTOR_CONSENT_REQUIRED",
                message="Active, non-expired patient consent is required to open this report.",
            )
        if is_download and not grant.can_download:
            raise PermissionDeniedError(
                code="DOCTOR_DOWNLOAD_NOT_PERMITTED",
                message="The patient permitted view-only access without file downloads.",
            )
        return grant, report.institution_id

    raise PermissionDeniedError(
        code="REPORT_ACCESS_DENIED",
        message="You are not authorized to open this medical report.",
    )
