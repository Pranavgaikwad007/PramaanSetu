"""Enable deny-by-default Row Level Security and append-only audit guard.

Revision ID: 0002_phase2_rls_and_audit_guard
Revises: 0001_phase2_initial_schema
Create Date: 2026-12-12 17:12:00.000000
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0002_phase2_rls_and_audit_guard"
down_revision: str | Sequence[str] | None = "0001_phase2_initial_schema"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

APPLICATION_TABLES = (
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

    for table_name in (*APPLICATION_TABLES, "alembic_version"):
        op.execute(f'ALTER TABLE public."{table_name}" ENABLE ROW LEVEL SECURITY;')
        op.execute(f'REVOKE ALL ON public."{table_name}" FROM PUBLIC;')
        op.execute(
            f"""
            DO $$
            BEGIN
                IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
                    EXECUTE 'REVOKE ALL ON public."{table_name}" FROM anon';
                END IF;
                IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
                    EXECUTE 'REVOKE ALL ON public."{table_name}" FROM authenticated';
                END IF;
            END
            $$;
            """
        )

    op.execute(
        """
        CREATE OR REPLACE FUNCTION public.prevent_audit_event_mutation()
        RETURNS trigger
        LANGUAGE plpgsql
        AS $$
        BEGIN
            RAISE EXCEPTION 'audit_events records are append-only and cannot be modified or deleted via application operations.';
        END;
        $$;
        """
    )

    op.execute(
        """
        CREATE TRIGGER trg_audit_events_prevent_mutation
        BEFORE UPDATE OR DELETE ON public.audit_events
        FOR EACH ROW
        EXECUTE FUNCTION public.prevent_audit_event_mutation();
        """
    )


def downgrade() -> None:
    if op.get_bind().dialect.name != "postgresql":
        return

    op.execute("DROP TRIGGER IF EXISTS trg_audit_events_prevent_mutation ON public.audit_events;")
    op.execute("DROP FUNCTION IF EXISTS public.prevent_audit_event_mutation();")

    for table_name in (*APPLICATION_TABLES, "alembic_version"):
        op.execute(f'ALTER TABLE public."{table_name}" DISABLE ROW LEVEL SECURITY;')
