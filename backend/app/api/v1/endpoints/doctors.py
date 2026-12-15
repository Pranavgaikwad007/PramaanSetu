"""Doctor domain endpoints: profile, directory of verified doctors, and authorized reports."""

from __future__ import annotations

from datetime import UTC, datetime

from fastapi import APIRouter
from sqlalchemy import select
from sqlalchemy.orm import joinedload

from app.api.dependencies import CurrentUser, DbSession, DoctorUser
from app.core.exceptions import NotFoundError
from app.models.enums import DoctorVerificationStatus, SharingGrantStatus, SharingGrantType
from app.models.identity import DoctorProfile, Profile
from app.models.reports import MedicalReport
from app.models.sharing import SharingGrant
from app.schemas.common import ErrorEnvelope
from app.schemas.domain import DoctorProfileOut
from app.schemas.sprint2 import ApprovedDoctorOptionOut, MedicalReportDetailOut
from app.services.report_service import serialize_medical_report_detail

router = APIRouter(prefix="/doctors", tags=["doctors"])


@router.get(
    "/approved",
    response_model=list[ApprovedDoctorOptionOut],
    responses={401: {"model": ErrorEnvelope}},
    summary="List verified doctors available for patient-controlled report sharing",
)
def list_approved_doctors(
    current_user: CurrentUser,
    db: DbSession,
) -> list[ApprovedDoctorOptionOut]:
    rows = db.scalars(
        select(DoctorProfile)
        .options(
            joinedload(DoctorProfile.user),
            joinedload(DoctorProfile.affiliated_institution),
        )
        .where(DoctorProfile.verification_status == DoctorVerificationStatus.VERIFIED)
        .order_by(DoctorProfile.created_at.desc())
    ).all()
    return [
        ApprovedDoctorOptionOut(
            user_id=doc.user_id,
            doctor_profile_id=doc.id,
            full_name=doc.user.full_name if doc.user else "Verified Doctor",
            specialization=doc.specialization,
            registering_council=doc.registering_council,
            medical_registration_number=doc.medical_registration_number,
            affiliated_institution_name=(
                doc.affiliated_institution.name
                if doc.affiliated_institution is not None
                else doc.affiliated_institution_name
            ),
        )
        for doc in rows
        if doc.user_id != current_user.user_id
    ]


@router.get(
    "/me",
    response_model=DoctorProfileOut,
    responses={
        401: {"model": ErrorEnvelope},
        403: {"model": ErrorEnvelope},
        404: {"model": ErrorEnvelope},
    },
    summary="Retrieve authenticated doctor profile and verification status",
)
def get_doctor_profile(current_user: DoctorUser, db: DbSession) -> DoctorProfileOut:
    doc = db.scalar(select(DoctorProfile).where(DoctorProfile.user_id == current_user.user_id))
    if doc is None:
        raise NotFoundError(
            code="DOCTOR_PROFILE_NOT_FOUND",
            message="Doctor credential profile was not found.",
        )
    return DoctorProfileOut.model_validate(doc)


@router.get(
    "/me/authorized-reports",
    response_model=list[MedicalReportDetailOut],
    responses={401: {"model": ErrorEnvelope}, 403: {"model": ErrorEnvelope}},
    summary="List reports explicitly shared with a verified doctor via active patient consent",
)
def list_doctor_authorized_reports(
    current_user: DoctorUser,
    db: DbSession,
) -> list[MedicalReportDetailOut]:
    doc = db.scalar(select(DoctorProfile).where(DoctorProfile.user_id == current_user.user_id))
    if doc is None or doc.verification_status != DoctorVerificationStatus.VERIFIED:
        return []

    now = datetime.now(UTC)
    grants = db.scalars(
        select(SharingGrant)
        .where(
            SharingGrant.grantee_user_id == current_user.user_id,
            SharingGrant.grant_type == SharingGrantType.DOCTOR_CONSENT,
            SharingGrant.status == SharingGrantStatus.ACTIVE,
            SharingGrant.revoked_at.is_(None),
            SharingGrant.expires_at > now,
        )
        .order_by(SharingGrant.expires_at.desc())
    ).all()

    active_by_report: dict = {}
    for grant in grants:
        if not grant.can_view:
            continue
        if grant.max_views is not None and grant.view_count >= grant.max_views:
            continue
        if grant.report_id not in active_by_report:
            active_by_report[grant.report_id] = grant

    if not active_by_report:
        return []

    reports = (
        db.scalars(
            select(MedicalReport)
            .options(
                joinedload(MedicalReport.patient).joinedload(Profile.patient_profile),
                joinedload(MedicalReport.institution),
                joinedload(MedicalReport.versions),
            )
            .where(MedicalReport.id.in_(list(active_by_report.keys())))
            .order_by(MedicalReport.created_at.desc())
        )
        .unique()
        .all()
    )

    return [
        serialize_medical_report_detail(
            db,
            r,
            can_download=bool(active_by_report[r.id].can_download),
            grant_expires_at=active_by_report[r.id].expires_at,
        )
        for r in reports
    ]
