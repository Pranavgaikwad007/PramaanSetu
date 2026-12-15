"""Tests for all 16 SQLAlchemy models, relationships, constraints, and transaction rollback."""

from __future__ import annotations

from datetime import UTC, date, datetime, timedelta
from uuid import uuid4

import pytest
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, sessionmaker

from app.core.database import build_engine
from app.core.security import hash_share_token
from app.models import (
    AccessRequest,
    AuditEvent,
    Base,
    BlockchainTransaction,
    DoctorProfile,
    Institution,
    InstitutionDocument,
    InstitutionMembership,
    MedicalReport,
    Notification,
    PatientAssociation,
    PatientProfile,
    Profile,
    ReportVersion,
    SharingGrant,
    UserRole,
    VerificationEvent,
)
from app.models.enums import (
    AccountStatus,
    AuditOutcome,
    BlockchainTxStatus,
    BlockchainTxType,
    InstitutionDocumentType,
    InstitutionType,
    MembershipRole,
    NotificationCategory,
    ReportLifecycleStatus,
    SharingGrantType,
    UserRoleType,
    VerificationMethod,
)


def _create_profile(session: Session, email: str, full_name: str) -> Profile:
    profile = Profile(
        id=uuid4(),
        email=email,
        full_name=full_name,
        account_status=AccountStatus.ACTIVE,
    )
    session.add(profile)
    session.flush()
    return profile


def _create_institution(session: Session, creator: Profile, reg_num: str) -> Institution:
    inst = Institution(
        name="City Diagnostics Demo",
        institution_type=InstitutionType.DIAGNOSTIC_LAB,
        registration_number=reg_num,
        official_email="lab@citydiagnostics.invalid",
        address_summary="100 Demo Medical Plaza",
        created_by_user_id=creator.id,
    )
    session.add(inst)
    session.flush()
    return inst


def test_all_16_domain_tables_and_relationships(db_session: Session) -> None:
    expected_tables = {
        "profiles",
        "user_roles",
        "patient_profiles",
        "doctor_profiles",
        "institutions",
        "institution_memberships",
        "institution_documents",
        "patient_associations",
        "medical_reports",
        "report_versions",
        "blockchain_transactions",
        "access_requests",
        "sharing_grants",
        "verification_events",
        "notifications",
        "audit_events",
        "report_requests",
        "report_access_events",
    }
    assert set(Base.metadata.tables.keys()) == expected_tables

    patient = _create_profile(db_session, "patient@example.invalid", "Patient One")
    doctor = _create_profile(db_session, "doctor@example.invalid", "Doctor Two")
    staff = _create_profile(db_session, "staff@example.invalid", "Lab Issuer")

    db_session.add(UserRole(user_id=patient.id, role=UserRoleType.PATIENT, is_primary=True))
    db_session.add(PatientProfile(user_id=patient.id, patient_reference_code="PT-2026-0001"))

    inst = _create_institution(db_session, staff, "REG-SYNTH-001")
    db_session.add(
        DoctorProfile(
            user_id=doctor.id,
            medical_registration_number="MED-001",
            registering_council="Synthetic Council",
            specialization="Cardiology",
            affiliated_institution_id=inst.id,
        )
    )
    db_session.add(
        InstitutionMembership(
            institution_id=inst.id,
            user_id=staff.id,
            membership_role=MembershipRole.ISSUER,
        )
    )
    db_session.add(
        InstitutionDocument(
            institution_id=inst.id,
            uploaded_by_user_id=staff.id,
            document_type=InstitutionDocumentType.REGISTRATION_CERTIFICATE,
            original_filename="cert.pdf",
            mime_type="application/pdf",
            file_size_bytes=2048,
            sha256_digest="a" * 64,
            storage_bucket="institution-verification",
            storage_object_path=f"institutions/{inst.id}/verification/reg/doc1.pdf",
        )
    )
    db_session.add(
        PatientAssociation(
            institution_id=inst.id,
            patient_user_id=patient.id,
            associated_by_user_id=staff.id,
        )
    )

    report = MedicalReport(
        verification_id="PS-2026-00001",
        patient_user_id=patient.id,
        institution_id=inst.id,
        issued_by_user_id=staff.id,
        report_category="PATHOLOGY",
        report_title="Complete Blood Count",
        report_date=date(2026, 12, 12),
        lifecycle_status=ReportLifecycleStatus.PENDING_ANCHOR,
    )
    db_session.add(report)
    db_session.flush()

    version = ReportVersion(
        report_id=report.id,
        version_number=1,
        storage_bucket="medical-reports",
        storage_object_path=f"institutions/{inst.id}/reports/{report.id}/v1/blob.enc",
        original_filename="cbc.pdf",
        mime_type="application/pdf",
        file_size_bytes=4096,
        document_sha256="b" * 64,
        commitment_salt_hex="c" * 64,
        onchain_commitment_hex="0x" + ("d" * 64),
        wrapped_dek_b64="dGVzdA==",
        encryption_iv_b64="dGVzdA==",
        encryption_tag_b64="dGVzdA==",
        created_by_user_id=staff.id,
    )
    db_session.add(version)
    db_session.flush()
    report.current_version_id = version.id

    tx = BlockchainTransaction(
        tx_type=BlockchainTxType.ANCHOR_REPORT,
        related_institution_id=inst.id,
        related_report_version_id=version.id,
        blockchain_network="Hardhat Local",
        chain_id=31337,
        contract_address="0x" + ("1" * 40),
        status=BlockchainTxStatus.QUEUED,
    )
    db_session.add(tx)

    now = datetime.now(UTC)
    req = AccessRequest(
        requester_doctor_id=doctor.id,
        patient_user_id=patient.id,
        report_id=report.id,
        institution_id=inst.id,
        purpose="Follow-up consultation",
        requested_duration_hours=48,
        expires_at=now + timedelta(days=7),
    )
    db_session.add(req)
    db_session.flush()

    grant = SharingGrant(
        report_id=report.id,
        patient_user_id=patient.id,
        grantee_user_id=doctor.id,
        source_access_request_id=req.id,
        grant_type=SharingGrantType.DOCTOR_CONSENT,
        share_token_digest=hash_share_token("sample-ephemeral-token"),
        valid_from=now,
        expires_at=now + timedelta(hours=48),
    )
    db_session.add(grant)

    db_session.add(
        VerificationEvent(
            report_id=report.id,
            report_version_id=version.id,
            verification_id_input=report.verification_id,
            verification_method=VerificationMethod.ID_LOOKUP,
            verdict="VERIFICATION_PENDING",
            correlation_id="req_test_001",
        )
    )
    db_session.add(
        Notification(
            recipient_user_id=patient.id,
            category=NotificationCategory.REPORT,
            title="Report Issued",
            body="Your report is queued for blockchain registration.",
            resource_type="medical_report",
            resource_id=report.id,
        )
    )
    db_session.add(
        AuditEvent(
            actor_user_id=staff.id,
            actor_role="INSTITUTION_STAFF",
            action="REPORT_VERSION_CREATED",
            resource_type="medical_report",
            resource_id=str(report.id),
            outcome=AuditOutcome.SUCCESS,
            correlation_id="req_test_001",
            metadata_json={"version": 1},
        )
    )
    db_session.commit()

    assert report.current_version_id == version.id
    assert len(report.versions) == 1
    assert len(patient.patient_reports) == 1
    assert len(doctor.received_sharing_grants) == 1


def test_duplicate_prevention_and_check_constraints(db_session: Session) -> None:
    p1 = _create_profile(db_session, "dup@example.invalid", "Dup One")
    db_session.commit()

    # Duplicate email must fail
    db_session.add(Profile(id=uuid4(), email="dup@example.invalid", full_name="Dup Two"))
    with pytest.raises(IntegrityError):
        db_session.commit()
    db_session.rollback()

    # Self-access request must fail check constraint
    with pytest.raises(IntegrityError):
        db_session.add(
            AccessRequest(
                requester_doctor_id=p1.id,
                patient_user_id=p1.id,
                purpose="Invalid self request",
                requested_duration_hours=24,
                expires_at=datetime.now(UTC) + timedelta(days=1),
            )
        )
        db_session.commit()
    db_session.rollback()

    # Invalid sharing grant window (expires_at <= valid_from) must fail
    inst = _create_institution(db_session, p1, "REG-CHK-001")
    rep = MedicalReport(
        verification_id="PS-CHK-00001",
        patient_user_id=p1.id,
        institution_id=inst.id,
        issued_by_user_id=p1.id,
        report_category="RADIOLOGY",
        report_title="Chest X-Ray",
        report_date=date(2026, 12, 12),
    )
    db_session.add(rep)
    db_session.flush()
    now = datetime.now(UTC)
    db_session.add(
        SharingGrant(
            report_id=rep.id,
            patient_user_id=p1.id,
            grantee_user_id=p1.id,
            grant_type=SharingGrantType.DOCTOR_CONSENT,
            valid_from=now,
            expires_at=now - timedelta(hours=1),
        )
    )
    with pytest.raises(IntegrityError):
        db_session.commit()
    db_session.rollback()


def test_restrict_delete_and_transaction_rollback(isolated_settings) -> None:
    assert isolated_settings.sqlalchemy_database_url is not None
    engine = build_engine(isolated_settings.sqlalchemy_database_url, isolated_settings)
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autocommit=False, autoflush=False, class_=Session)

    patient_id = uuid4()
    with factory() as s:
        p = _create_profile(s, "owner@example.invalid", "Report Owner")
        patient_id = p.id
        inst = _create_institution(s, p, "REG-RES-001")
        s.add(
            MedicalReport(
                verification_id="PS-RES-00001",
                patient_user_id=p.id,
                institution_id=inst.id,
                issued_by_user_id=p.id,
                report_category="LAB",
                report_title="Lipid Profile",
                report_date=date(2026, 12, 12),
            )
        )
        s.commit()

    # Deleting a profile with existing medical_reports must be blocked by RESTRICT FK
    with factory() as s:
        target = s.get(Profile, patient_id)
        assert target is not None
        s.delete(target)
        with pytest.raises(IntegrityError):
            s.commit()
        s.rollback()

    # Unhandled exception rolls back uncommitted changes cleanly
    rollback_id = uuid4()
    try:
        with factory() as s:
            s.add(Profile(id=rollback_id, email="temp@example.invalid", full_name="Temp User"))
            s.flush()
            raise RuntimeError("Simulated mid-transaction error")
    except RuntimeError:
        pass

    with factory() as s:
        assert s.get(Profile, rollback_id) is None

    engine.dispose()
