"""Shared query & serialization helpers for portal and admin services."""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models.enums import ReportRequestStatus
from app.models.identity import DoctorProfile, PatientProfile, Profile
from app.models.institutions import Institution, InstitutionMembership, PatientAssociation
from app.models.reports import MedicalReport, ReportAccessEvent, ReportRequest
from app.schemas.sprint1 import (
    AdminDoctorItemOut,
    AdminInstitutionItemOut,
    AdminReportMetadataOut,
    InstitutionPatientOut,
    ReportAccessEventOut,
    ReportRequestOut,
)


def serialize_report_request(db: Session, row: ReportRequest) -> ReportRequestOut:
    """Build enriched ReportRequestOut without exposing confidential report files."""
    patient = row.patient or db.get(Profile, row.patient_user_id)
    inst = row.institution or db.get(Institution, row.institution_id)
    pat_prof = (
        patient.patient_profile
        if patient and patient.patient_profile is not None
        else db.scalar(select(PatientProfile).where(PatientProfile.user_id == row.patient_user_id))
    )
    return ReportRequestOut(
        id=row.id,
        patient_user_id=row.patient_user_id,
        patient_name=patient.full_name if patient else "Unknown Patient",
        patient_email=patient.email if patient else "",
        patient_reference_code=pat_prof.patient_reference_code if pat_prof else None,
        institution_id=row.institution_id,
        institution_name=inst.name if inst else "Unknown Institution",
        institution_type=inst.institution_type if inst else row.institution.institution_type,
        report_type=row.report_type,
        test_date=row.test_date,
        reference_number=row.reference_number,
        patient_message=row.patient_message,
        status=row.status,
        status_note=row.status_note,
        linked_report_id=row.linked_report_id,
        handled_by_user_id=row.handled_by_user_id,
        handled_at=row.handled_at,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def query_report_requests(
    db: Session,
    *,
    patient_user_id: UUID | None = None,
    institution_id: UUID | None = None,
    status_filter: ReportRequestStatus | None = None,
) -> list[ReportRequestOut]:
    stmt = (
        select(ReportRequest)
        .options(
            joinedload(ReportRequest.patient).joinedload(Profile.patient_profile),
            joinedload(ReportRequest.institution),
        )
        .order_by(ReportRequest.created_at.desc())
    )
    if patient_user_id is not None:
        stmt = stmt.where(ReportRequest.patient_user_id == patient_user_id)
    if institution_id is not None:
        stmt = stmt.where(ReportRequest.institution_id == institution_id)
    if status_filter is not None:
        stmt = stmt.where(ReportRequest.status == status_filter)

    rows = db.scalars(stmt).all()
    return [serialize_report_request(db, r) for r in rows]


def build_admin_institution_item(db: Session, inst: Institution) -> AdminInstitutionItemOut:
    member_count = (
        db.scalar(
            select(func.count(InstitutionMembership.id)).where(
                InstitutionMembership.institution_id == inst.id
            )
        )
        or 0
    )
    assoc_count = (
        db.scalar(
            select(func.count(PatientAssociation.id)).where(
                PatientAssociation.institution_id == inst.id
            )
        )
        or 0
    )
    report_count = (
        db.scalar(
            select(func.count(MedicalReport.id)).where(MedicalReport.institution_id == inst.id)
        )
        or 0
    )
    pending_req_count = (
        db.scalar(
            select(func.count(ReportRequest.id)).where(
                ReportRequest.institution_id == inst.id,
                ReportRequest.status.in_(
                    [ReportRequestStatus.PENDING, ReportRequestStatus.PROCESSING]
                ),
            )
        )
        or 0
    )

    return AdminInstitutionItemOut(
        id=inst.id,
        name=inst.name,
        institution_type=inst.institution_type,
        registration_number=inst.registration_number,
        official_email=inst.official_email,
        contact_number=inst.contact_number,
        address_summary=inst.address_summary,
        approval_status=inst.approval_status,
        member_count=int(member_count),
        associated_patient_count=int(assoc_count),
        issued_report_count=int(report_count),
        pending_request_count=int(pending_req_count),
        reviewed_at=inst.reviewed_at,
        created_at=inst.created_at,
    )


def build_admin_doctor_item(doc: DoctorProfile) -> AdminDoctorItemOut:
    return AdminDoctorItemOut(
        doctor_profile_id=doc.id,
        user_id=doc.user_id,
        full_name=doc.user.full_name,
        email=doc.user.email,
        phone=doc.user.phone,
        medical_registration_number=doc.medical_registration_number,
        registering_council=doc.registering_council,
        specialization=doc.specialization,
        affiliated_institution_id=doc.affiliated_institution_id,
        affiliated_institution_name=(
            doc.affiliated_institution.name
            if doc.affiliated_institution is not None
            else doc.affiliated_institution_name
        ),
        verification_status=doc.verification_status,
        verified_at=doc.verified_at,
        created_at=doc.created_at,
    )


def query_institution_patients(
    db: Session,
    *,
    institution_id: UUID,
) -> list[InstitutionPatientOut]:
    associations = db.scalars(
        select(PatientAssociation)
        .options(joinedload(PatientAssociation.patient).joinedload(Profile.patient_profile))
        .where(PatientAssociation.institution_id == institution_id)
        .order_by(PatientAssociation.created_at.desc())
    ).all()
    return [
        InstitutionPatientOut(
            association_id=a.id,
            patient_user_id=a.patient_user_id,
            full_name=a.patient.full_name,
            email=a.patient.email,
            patient_reference_code=(
                a.patient.patient_profile.patient_reference_code
                if a.patient.patient_profile
                else None
            ),
            association_status=a.status.value,
            created_at=a.created_at,
        )
        for a in associations
    ]


def query_report_metadata(
    db: Session,
    *,
    institution_id: UUID | None = None,
    search: str | None = None,
) -> list[AdminReportMetadataOut]:
    stmt = (
        select(MedicalReport)
        .options(
            joinedload(MedicalReport.patient),
            joinedload(MedicalReport.institution),
        )
        .order_by(MedicalReport.created_at.desc())
    )
    if institution_id is not None:
        stmt = stmt.where(MedicalReport.institution_id == institution_id)
    if search and search.strip():
        term = f"%{search.strip().lower()}%"
        stmt = stmt.where(
            func.lower(MedicalReport.report_title).like(term)
            | func.lower(MedicalReport.verification_id).like(term)
            | func.lower(MedicalReport.report_category).like(term)
        )
    rows = db.scalars(stmt).all()
    return [
        AdminReportMetadataOut(
            id=r.id,
            verification_id=r.verification_id,
            report_title=r.report_title,
            report_category=r.report_category,
            report_date=r.report_date,
            lifecycle_status=r.lifecycle_status,
            patient_user_id=r.patient_user_id,
            patient_name=r.patient.full_name,
            institution_id=r.institution_id,
            institution_name=r.institution.name,
            created_at=r.created_at,
        )
        for r in rows
    ]


def query_report_access_events(
    db: Session,
    *,
    institution_id: UUID | None = None,
) -> list[ReportAccessEventOut]:
    stmt = (
        select(ReportAccessEvent)
        .options(
            joinedload(ReportAccessEvent.report),
            joinedload(ReportAccessEvent.actor),
            joinedload(ReportAccessEvent.institution),
        )
        .order_by(ReportAccessEvent.created_at.desc())
        .limit(100)
    )
    if institution_id is not None:
        stmt = stmt.where(ReportAccessEvent.institution_id == institution_id)
    rows = db.scalars(stmt).all()
    return [
        ReportAccessEventOut(
            id=ev.id,
            report_id=ev.report_id,
            report_title=ev.report.report_title,
            verification_id=ev.report.verification_id,
            actor_user_id=ev.actor_user_id,
            actor_name=ev.actor.full_name,
            actor_role=ev.actor_role,
            institution_id=ev.institution_id,
            institution_name=ev.institution.name if ev.institution else None,
            event_type=ev.event_type,
            correlation_id=ev.correlation_id,
            created_at=ev.created_at,
        )
        for ev in rows
    ]
