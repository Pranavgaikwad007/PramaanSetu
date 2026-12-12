"""Isolated PostgreSQL integration tests (never executed against main Supabase DB).

Configure TEST_DATABASE_URL pointing to a dedicated isolated PostgreSQL database
(e.g., PostgreSQL 17 CI service container) to execute these tests.
Set REQUIRE_POSTGRES_TESTS=1 to fail instead of skipping when TEST_DATABASE_URL is missing.
"""

from __future__ import annotations

import os
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from urllib.parse import urlparse
from uuid import uuid4

import pytest
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.exc import IntegrityError, InternalError, ProgrammingError
from sqlalchemy.orm import Session, sessionmaker

from alembic import command
from app.core.config import normalize_postgres_url
from app.core.security import hash_share_token
from app.models import (
    AccessRequest,
    AuditEvent,
    Base,
    Institution,
    MedicalReport,
    Profile,
    ReportVersion,
    SharingGrant,
)
from app.models.enums import (
    AccountStatus,
    AnchorStatus,
    AuditOutcome,
    InstitutionType,
    ReportLifecycleStatus,
    SharingGrantType,
)

BACKEND_ROOT = Path(__file__).resolve().parents[1]


def _get_isolated_postgres_url() -> str:
    raw = os.environ.get("TEST_DATABASE_URL", "").strip()
    if not raw:
        msg = (
            "Isolated PostgreSQL TEST_DATABASE_URL not configured "
            "(no local PostgreSQL/Docker/WSL instance available)."
        )
        if os.environ.get("REQUIRE_POSTGRES_TESTS") == "1":
            pytest.fail(msg)
        pytest.skip(msg)
    parsed = urlparse(raw)
    host = (parsed.hostname or "").lower()
    if "supabase.co" in host or "supabase.com" in host:
        raise RuntimeError(
            "Refusing to run destructive PostgreSQL integration tests against a Supabase host."
        )
    normalized = normalize_postgres_url(raw, ssl_mode="disable")
    assert normalized is not None
    if not normalized.startswith("postgresql+psycopg://"):
        raise RuntimeError("TEST_DATABASE_URL must be a PostgreSQL connection URI.")
    return normalized


@pytest.fixture(scope="module")
def pg_engine():
    db_url = _get_isolated_postgres_url()
    cfg = Config(str(BACKEND_ROOT / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND_ROOT / "alembic"))
    cfg.set_main_option("sqlalchemy.url", db_url)

    # Start from clean empty base, upgrade to head, verify downgrade to base, then upgrade to head
    command.downgrade(cfg, "base")
    command.upgrade(cfg, "head")
    command.downgrade(cfg, "base")

    probe_engine = create_engine(db_url, future=True)
    remaining = set(inspect(probe_engine).get_table_names(schema="public")) - {"alembic_version"}
    probe_engine.dispose()
    assert remaining == set(), f"Downgrade left unexpected tables: {remaining}"

    command.upgrade(cfg, "head")
    engine = create_engine(db_url, future=True)
    yield engine
    command.downgrade(cfg, "base")
    engine.dispose()


def test_pg_schema_models_and_migration_consistency(pg_engine) -> None:
    inspector = inspect(pg_engine)
    tables = set(inspector.get_table_names(schema="public"))
    assert set(Base.metadata.tables.keys()).issubset(tables)
    assert "alembic_version" in tables

    with pg_engine.connect() as conn:
        mc = MigrationContext.configure(
            conn,
            opts={"compare_type": True},
        )
        diffs = compare_metadata(mc, Base.metadata)
        assert diffs == [], f"Schema drift detected: {diffs}"

        # Verify PostgreSQL-native UUID, JSONB, and TIMESTAMPTZ column types
        col_types = {
            (r[0], r[1]): r[2]
            for r in conn.execute(
                text(
                    "SELECT table_name, column_name, data_type "
                    "FROM information_schema.columns "
                    "WHERE table_schema = 'public' AND table_name IN ('profiles', 'audit_events')"
                )
            ).fetchall()
        }
        assert col_types[("profiles", "id")] == "uuid"
        assert col_types[("profiles", "created_at")] == "timestamp with time zone"
        assert col_types[("audit_events", "metadata_json")] == "jsonb"


def test_pg_constraints_rollbacks_and_immutability_triggers(pg_engine) -> None:
    factory = sessionmaker(bind=pg_engine, autocommit=False, autoflush=False, class_=Session)

    patient_id = uuid4()
    staff_id = uuid4()
    with factory() as s:
        p = Profile(
            id=patient_id,
            email="pg.patient@example.invalid",
            full_name="PG Patient",
            account_status=AccountStatus.ACTIVE,
        )
        st = Profile(
            id=staff_id,
            email="pg.staff@example.invalid",
            full_name="PG Staff",
            account_status=AccountStatus.ACTIVE,
        )
        s.add_all([p, st])
        s.flush()

        inst = Institution(
            name="PG Medical Center",
            institution_type=InstitutionType.HOSPITAL,
            registration_number="PG-REG-001",
            official_email="pg@hospital.invalid",
            address_summary="10 PG Test Way",
            created_by_user_id=st.id,
        )
        s.add(inst)
        s.flush()

        report = MedicalReport(
            verification_id="PS-PG-2026-0001",
            patient_user_id=p.id,
            institution_id=inst.id,
            issued_by_user_id=st.id,
            report_category="PATHOLOGY",
            report_title="PG Panel",
            report_date=date(2026, 12, 12),
            lifecycle_status=ReportLifecycleStatus.PENDING_ANCHOR,
        )
        s.add(report)
        s.flush()

        v1 = ReportVersion(
            report_id=report.id,
            version_number=1,
            storage_bucket="medical-reports",
            storage_object_path=f"institutions/{inst.id}/reports/{report.id}/v1/blob.enc",
            original_filename="panel.pdf",
            mime_type="application/pdf",
            file_size_bytes=1024,
            document_sha256="a" * 64,
            commitment_salt_hex="b" * 64,
            onchain_commitment_hex="0x" + ("c" * 64),
            wrapped_dek_b64="dGVzdA==",
            encryption_iv_b64="dGVzdA==",
            encryption_tag_b64="dGVzdA==",
            created_by_user_id=st.id,
        )
        s.add(v1)
        s.flush()
        report.current_version_id = v1.id

        audit = AuditEvent(
            actor_user_id=st.id,
            actor_role="INSTITUTION_STAFF",
            action="REPORT_ISSUED",
            resource_type="medical_report",
            resource_id=str(report.id),
            outcome=AuditOutcome.SUCCESS,
            correlation_id="req_pg_test_01",
            metadata_json={"version": 1, "verified": True},
        )
        s.add(audit)

        now = datetime.now(UTC)
        grant = SharingGrant(
            report_id=report.id,
            patient_user_id=p.id,
            grantee_user_id=st.id,
            grant_type=SharingGrantType.DOCTOR_CONSENT,
            share_token_digest=hash_share_token("pg-secret-token"),
            valid_from=now,
            expires_at=now + timedelta(hours=12),
        )
        s.add(grant)
        s.commit()

    # Duplicate report version (report_id, version_number=1) rejected
    with factory() as s:
        rep = s.query(MedicalReport).first()
        assert rep is not None
        s.add(
            ReportVersion(
                report_id=rep.id,
                version_number=1,
                storage_bucket="medical-reports",
                storage_object_path=f"institutions/{rep.institution_id}/reports/{rep.id}/v1/dup.enc",
                original_filename="dup.pdf",
                mime_type="application/pdf",
                file_size_bytes=512,
                document_sha256="1" * 64,
                commitment_salt_hex="2" * 64,
                onchain_commitment_hex="0x" + ("3" * 64),
                wrapped_dek_b64="dGVzdA==",
                encryption_iv_b64="dGVzdA==",
                encryption_tag_b64="dGVzdA==",
                created_by_user_id=staff_id,
            )
        )
        with pytest.raises(IntegrityError):
            s.commit()
        s.rollback()

    # Audit event mutation & deletion blocked by trigger
    with factory() as s:
        with pytest.raises((InternalError, ProgrammingError)):
            s.execute(text("UPDATE public.audit_events SET action = 'TAMPERED'"))
            s.commit()
        s.rollback()

    with factory() as s:
        with pytest.raises((InternalError, ProgrammingError)):
            s.execute(text("DELETE FROM public.audit_events"))
            s.commit()
        s.rollback()

    # report_versions immutable hash overwrite & delete blocked, anchor_status allowed
    with factory() as s:
        with pytest.raises((InternalError, ProgrammingError)):
            s.execute(
                text(
                    "UPDATE public.report_versions SET document_sha256 = repeat('f', 64)"
                )
            )
            s.commit()
        s.rollback()

    with factory() as s:
        with pytest.raises((InternalError, ProgrammingError)):
            s.execute(text("DELETE FROM public.report_versions"))
            s.commit()
        s.rollback()

    with factory() as s:
        v = s.query(ReportVersion).first()
        assert v is not None
        v.anchor_status = AnchorStatus.CONFIRMED
        s.commit()

    # ON DELETE RESTRICT blocks removing a profile owning a medical_report
    with factory() as s:
        owner = s.get(Profile, patient_id)
        assert owner is not None
        s.delete(owner)
        with pytest.raises(IntegrityError):
            s.commit()
        s.rollback()

    # Self-access request violates check constraint and transaction rolls back cleanly
    uncommitted_id = uuid4()
    with factory() as s:
        s.add(Profile(id=uncommitted_id, email="rollback@example.invalid", full_name="Rollback"))
        s.add(
            AccessRequest(
                requester_doctor_id=patient_id,
                patient_user_id=patient_id,
                purpose="Invalid",
                requested_duration_hours=12,
                expires_at=datetime.now(UTC) + timedelta(days=1),
            )
        )
        with pytest.raises(IntegrityError):
            s.commit()
        s.rollback()

    with factory() as s:
        assert s.get(Profile, uncommitted_id) is None


def test_pg_rls_and_non_privileged_runtime_role_boundaries(pg_engine) -> None:
    with pg_engine.begin() as conn:
        # Non-privileged pramaansetu_runtime must exist with NOBYPASSRLS and NO SUPERUSER
        row = conn.execute(
            text(
                "SELECT rolsuper, rolcreaterole, rolcreatedb, rolbypassrls "
                "FROM pg_roles WHERE rolname = 'pramaansetu_runtime'"
            )
        ).one()
        assert row == (False, False, False, False)

        # Switching to pramaansetu_runtime sees 0 rows due to deny-by-default RLS
        conn.execute(text("SET LOCAL ROLE pramaansetu_runtime"))
        assert conn.execute(text("SELECT count(*) FROM public.medical_reports")).scalar_one() == 0
        assert conn.execute(text("SELECT count(*) FROM public.profiles")).scalar_one() == 0

        # Deny-by-default RLS blocks unauthorized inserts under runtime role
        with pytest.raises((ProgrammingError, InternalError)):
            with conn.begin_nested():
                conn.execute(
                    text(
                        "INSERT INTO public.profiles (id, email, full_name, account_status) "
                        "VALUES (:id, 'rls.blocked@example.invalid', 'Blocked', 'ACTIVE')"
                    ),
                    {"id": str(uuid4())},
                )

        # Revoked DELETE privilege blocks deletions under runtime role
        with pytest.raises((ProgrammingError, InternalError)):
            with conn.begin_nested():
                conn.execute(text("DELETE FROM public.medical_reports"))

        # Non-privileged runtime role cannot DDL/DROP tables
        with pytest.raises((ProgrammingError, InternalError)):
            with conn.begin_nested():
                conn.execute(text("DROP TABLE public.audit_events"))
