"""Harden report_versions immutability and define least-privilege runtime role.

Revision ID: 0003_phase2_1_hardening
Revises: 0002_phase2_rls_and_audit_guard
Create Date: 2026-12-12 17:32:00.000000
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0003_phase2_1_hardening"
down_revision: str | Sequence[str] | None = "0002_phase2_rls_and_audit_guard"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

ALL_TABLES = (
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
)


def upgrade() -> None:
    if op.get_bind().dialect.name != "postgresql":
        return

    # 1. Prevent silent overwrite or deletion of report_versions metadata/crypto fields
    op.execute(
        """
        CREATE OR REPLACE FUNCTION public.prevent_report_version_overwrite()
        RETURNS trigger
        LANGUAGE plpgsql
        AS $$
        BEGIN
            IF TG_OP = 'DELETE' THEN
                RAISE EXCEPTION 'report_versions records are append-only and cannot be deleted.';
            END IF;

            IF NEW.id IS DISTINCT FROM OLD.id
               OR NEW.report_id IS DISTINCT FROM OLD.report_id
               OR NEW.version_number IS DISTINCT FROM OLD.version_number
               OR NEW.supersedes_version_id IS DISTINCT FROM OLD.supersedes_version_id
               OR NEW.storage_bucket IS DISTINCT FROM OLD.storage_bucket
               OR NEW.storage_object_path IS DISTINCT FROM OLD.storage_object_path
               OR NEW.original_filename IS DISTINCT FROM OLD.original_filename
               OR NEW.mime_type IS DISTINCT FROM OLD.mime_type
               OR NEW.file_size_bytes IS DISTINCT FROM OLD.file_size_bytes
               OR NEW.document_sha256 IS DISTINCT FROM OLD.document_sha256
               OR NEW.commitment_salt_hex IS DISTINCT FROM OLD.commitment_salt_hex
               OR NEW.onchain_commitment_hex IS DISTINCT FROM OLD.onchain_commitment_hex
               OR NEW.wrapped_dek_b64 IS DISTINCT FROM OLD.wrapped_dek_b64
               OR NEW.encryption_iv_b64 IS DISTINCT FROM OLD.encryption_iv_b64
               OR NEW.encryption_tag_b64 IS DISTINCT FROM OLD.encryption_tag_b64
               OR NEW.key_version IS DISTINCT FROM OLD.key_version
               OR NEW.correction_note IS DISTINCT FROM OLD.correction_note
               OR NEW.created_by_user_id IS DISTINCT FROM OLD.created_by_user_id
               OR NEW.created_at IS DISTINCT FROM OLD.created_at
            THEN
                RAISE EXCEPTION 'Immutable report_versions columns cannot be overwritten; issue a new version instead.';
            END IF;

            RETURN NEW;
        END;
        $$;
        """
    )

    op.execute(
        """
        CREATE TRIGGER trg_report_versions_prevent_overwrite
        BEFORE UPDATE OR DELETE ON public.report_versions
        FOR EACH ROW
        EXECUTE FUNCTION public.prevent_report_version_overwrite();
        """
    )

    # 2. Provision non-privileged runtime capability role (NOLOGIN, NOBYPASSRLS, no DDL)
    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'pramaansetu_runtime') THEN
                CREATE ROLE pramaansetu_runtime
                    NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
            END IF;
        END
        $$;
        """
    )

    op.execute("REVOKE CREATE ON SCHEMA public FROM PUBLIC;")
    op.execute("GRANT USAGE ON SCHEMA public TO pramaansetu_runtime;")
    for tbl in ALL_TABLES:
        op.execute(f'REVOKE ALL ON public."{tbl}" FROM pramaansetu_runtime;')

    # Least-privilege table grants (no DELETE anywhere; append-only logs are SELECT+INSERT only)
    for tbl in (
        "profiles",
        "user_roles",
        "patient_profiles",
        "doctor_profiles",
        "institutions",
        "institution_memberships",
        "institution_documents",
        "patient_associations",
        "medical_reports",
        "blockchain_transactions",
        "access_requests",
        "sharing_grants",
        "notifications",
    ):
        op.execute(f'GRANT SELECT, INSERT, UPDATE ON public."{tbl}" TO pramaansetu_runtime;')

    op.execute(
        "GRANT SELECT, INSERT, UPDATE (anchor_status, version_status) "
        'ON public."report_versions" TO pramaansetu_runtime;'
    )
    op.execute('GRANT SELECT, INSERT ON public."verification_events" TO pramaansetu_runtime;')
    op.execute('GRANT SELECT, INSERT ON public."audit_events" TO pramaansetu_runtime;')


def downgrade() -> None:
    if op.get_bind().dialect.name != "postgresql":
        return

    op.execute(
        "DROP TRIGGER IF EXISTS trg_report_versions_prevent_overwrite ON public.report_versions;"
    )
    op.execute("DROP FUNCTION IF EXISTS public.prevent_report_version_overwrite();")
    op.execute(
        """
        DO $$
        BEGIN
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'pramaansetu_runtime') THEN
                REVOKE ALL ON ALL TABLES IN SCHEMA public FROM pramaansetu_runtime;
                REVOKE USAGE ON SCHEMA public FROM pramaansetu_runtime;
                DROP ROLE pramaansetu_runtime;
            END IF;
        END
        $$;
        """
    )
