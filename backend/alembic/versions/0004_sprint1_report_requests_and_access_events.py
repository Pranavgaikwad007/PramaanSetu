"""Add report_requests and report_access_events tables with RLS and runtime grants.

Revision ID: 0004_sprint1_requests_access
Revises: 0003_phase2_1_hardening
Create Date: 2026-12-15 22:12:00.000000
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0004_sprint1_requests_access"
down_revision: str | Sequence[str] | None = "0003_phase2_1_hardening"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

NEW_TABLES = ("report_requests", "report_access_events")


def upgrade() -> None:
    op.create_table(
        "report_requests",
        sa.Column("patient_user_id", sa.Uuid(), nullable=False),
        sa.Column("institution_id", sa.Uuid(), nullable=False),
        sa.Column("report_type", sa.String(length=120), nullable=False),
        sa.Column("test_date", sa.Date(), nullable=False),
        sa.Column("reference_number", sa.String(length=120), nullable=True),
        sa.Column("patient_message", sa.Text(), nullable=True),
        sa.Column(
            "status",
            sa.Enum(
                "PENDING",
                "PROCESSING",
                "FULFILLED",
                "REJECTED",
                name="reportrequeststatus",
                native_enum=False,
                create_constraint=True,
                length=24,
            ),
            nullable=False,
        ),
        sa.Column("status_note", sa.Text(), nullable=True),
        sa.Column("linked_report_id", sa.Uuid(), nullable=True),
        sa.Column("handled_by_user_id", sa.Uuid(), nullable=True),
        sa.Column("handled_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "length(trim(report_type)) >= 2",
            name=op.f("ck_report_requests_report_requests_report_type_min_len"),
        ),
        sa.CheckConstraint(
            "status <> 'FULFILLED' OR linked_report_id IS NOT NULL",
            name=op.f("ck_report_requests_report_requests_fulfilled_requires_report"),
        ),
        sa.ForeignKeyConstraint(
            ["handled_by_user_id"],
            ["profiles.id"],
            name=op.f("fk_report_requests_handled_by_user_id_profiles"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["institution_id"],
            ["institutions.id"],
            name=op.f("fk_report_requests_institution_id_institutions"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["linked_report_id"],
            ["medical_reports.id"],
            name=op.f("fk_report_requests_linked_report_id_medical_reports"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["patient_user_id"],
            ["profiles.id"],
            name=op.f("fk_report_requests_patient_user_id_profiles"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_report_requests")),
    )
    op.create_index(
        "ix_report_requests_inst_status_created",
        "report_requests",
        ["institution_id", "status", "created_at"],
        unique=False,
    )
    op.create_index(
        "ix_report_requests_patient_status_created",
        "report_requests",
        ["patient_user_id", "status", "created_at"],
        unique=False,
    )

    op.create_table(
        "report_access_events",
        sa.Column("report_id", sa.Uuid(), nullable=False),
        sa.Column("actor_user_id", sa.Uuid(), nullable=False),
        sa.Column("actor_role", sa.String(length=40), nullable=False),
        sa.Column("institution_id", sa.Uuid(), nullable=True),
        sa.Column(
            "event_type",
            sa.Enum(
                "VIEW",
                "DOWNLOAD",
                name="reportaccesseventtype",
                native_enum=False,
                create_constraint=True,
                length=20,
            ),
            nullable=False,
        ),
        sa.Column("correlation_id", sa.String(length=64), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["actor_user_id"],
            ["profiles.id"],
            name=op.f("fk_report_access_events_actor_user_id_profiles"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["institution_id"],
            ["institutions.id"],
            name=op.f("fk_report_access_events_institution_id_institutions"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["report_id"],
            ["medical_reports.id"],
            name=op.f("fk_report_access_events_report_id_medical_reports"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_report_access_events")),
    )
    op.create_index(
        "ix_report_access_events_inst_type_created",
        "report_access_events",
        ["institution_id", "event_type", "created_at"],
        unique=False,
    )
    op.create_index(
        "ix_report_access_events_report_created",
        "report_access_events",
        ["report_id", "created_at"],
        unique=False,
    )

    if op.get_bind().dialect.name != "postgresql":
        return

    for table_name in NEW_TABLES:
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
                IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'pramaansetu_runtime') THEN
                    EXECUTE 'REVOKE ALL ON public."{table_name}" FROM pramaansetu_runtime';
                END IF;
            END
            $$;
            """
        )

    op.execute(
        """
        DO $$
        BEGIN
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'pramaansetu_runtime') THEN
                GRANT SELECT, INSERT, UPDATE ON public."report_requests" TO pramaansetu_runtime;
                GRANT SELECT, INSERT ON public."report_access_events" TO pramaansetu_runtime;
            END IF;
        END
        $$;
        """
    )

    op.execute(
        """
        CREATE OR REPLACE FUNCTION public.prevent_report_access_event_mutation()
        RETURNS trigger
        LANGUAGE plpgsql
        AS $$
        BEGIN
            RAISE EXCEPTION 'report_access_events records are append-only and cannot be modified or deleted.';
        END;
        $$;
        """
    )

    op.execute(
        """
        CREATE TRIGGER trg_report_access_events_prevent_mutation
        BEFORE UPDATE OR DELETE ON public.report_access_events
        FOR EACH ROW
        EXECUTE FUNCTION public.prevent_report_access_event_mutation();
        """
    )


def downgrade() -> None:
    if op.get_bind().dialect.name == "postgresql":
        op.execute(
            "DROP TRIGGER IF EXISTS trg_report_access_events_prevent_mutation "
            "ON public.report_access_events;"
        )
        op.execute("DROP FUNCTION IF EXISTS public.prevent_report_access_event_mutation();")
        for table_name in NEW_TABLES:
            op.execute(f'ALTER TABLE public."{table_name}" DISABLE ROW LEVEL SECURITY;')

    op.drop_index("ix_report_access_events_report_created", table_name="report_access_events")
    op.drop_index(
        "ix_report_access_events_inst_type_created", table_name="report_access_events"
    )
    op.drop_table("report_access_events")

    op.drop_index("ix_report_requests_patient_status_created", table_name="report_requests")
    op.drop_index("ix_report_requests_inst_status_created", table_name="report_requests")
    op.drop_table("report_requests")
