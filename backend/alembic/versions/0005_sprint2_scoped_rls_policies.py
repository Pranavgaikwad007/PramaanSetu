"""Add narrowly scoped RLS policies for pramaansetu_runtime across all domain tables.

Revision ID: 0005_sprint2_rls_policies
Revises: 0004_sprint1_requests_access
Create Date: 2026-12-15 23:20:00.000000
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0005_sprint2_rls_policies"
down_revision: str | Sequence[str] | None = "0004_sprint1_requests_access"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

POLICY_DEFS: list[tuple[str, str, str]] = [
    # 1. profiles
    (
        "profiles",
        "rt_profiles_select",
        """
        FOR SELECT TO pramaansetu_runtime
        USING (
            public.app_request_active() AND (
                public.app_auth_stage() = 'auth_op'
                OR public.app_actor_role() = 'SUPER_ADMIN'
                OR id = public.app_actor_id()
                OR EXISTS (SELECT 1 FROM public.doctor_profiles dp WHERE dp.user_id = profiles.id)
                OR EXISTS (
                    SELECT 1 FROM public.report_requests rr
                    WHERE rr.patient_user_id = profiles.id
                      AND rr.institution_id = public.app_institution_id()
                )
                OR EXISTS (
                    SELECT 1 FROM public.patient_associations pa
                    WHERE pa.patient_user_id = profiles.id
                      AND pa.institution_id = public.app_institution_id()
                )
                OR EXISTS (
                    SELECT 1 FROM public.medical_reports mr
                    WHERE mr.patient_user_id = profiles.id
                      AND mr.institution_id = public.app_institution_id()
                )
                OR EXISTS (
                    SELECT 1 FROM public.sharing_grants sg
                    WHERE sg.patient_user_id = profiles.id
                      AND sg.grantee_user_id = public.app_actor_id()
                )
                OR EXISTS (
                    SELECT 1 FROM public.access_requests ar
                    WHERE ar.patient_user_id = profiles.id
                      AND ar.requester_doctor_id = public.app_actor_id()
                )
            )
        )
        """,
    ),
    (
        "profiles",
        "rt_profiles_insert",
        """
        FOR INSERT TO pramaansetu_runtime
        WITH CHECK (
            public.app_request_active() AND public.app_auth_stage() = 'auth_op'
        )
        """,
    ),
    (
        "profiles",
        "rt_profiles_update",
        """
        FOR UPDATE TO pramaansetu_runtime
        USING (
            public.app_request_active() AND (
                id = public.app_actor_id() OR public.app_actor_role() = 'SUPER_ADMIN'
            )
        )
        WITH CHECK (
            public.app_request_active() AND (
                id = public.app_actor_id() OR public.app_actor_role() = 'SUPER_ADMIN'
            )
        )
        """,
    ),
    # 2. user_roles
    (
        "user_roles",
        "rt_user_roles_select",
        """
        FOR SELECT TO pramaansetu_runtime
        USING (
            public.app_request_active() AND (
                public.app_auth_stage() = 'auth_op'
                OR public.app_actor_role() = 'SUPER_ADMIN'
                OR user_id = public.app_actor_id()
            )
        )
        """,
    ),
    (
        "user_roles",
        "rt_user_roles_insert",
        """
        FOR INSERT TO pramaansetu_runtime
        WITH CHECK (
            public.app_request_active() AND public.app_auth_stage() = 'auth_op'
        )
        """,
    ),
    # 3. patient_profiles
    (
        "patient_profiles",
        "rt_patient_profiles_select",
        """
        FOR SELECT TO pramaansetu_runtime
        USING (
            public.app_request_active() AND (
                public.app_auth_stage() = 'auth_op'
                OR public.app_actor_role() = 'SUPER_ADMIN'
                OR user_id = public.app_actor_id()
                OR EXISTS (
                    SELECT 1 FROM public.report_requests rr
                    WHERE rr.patient_user_id = patient_profiles.user_id
                      AND rr.institution_id = public.app_institution_id()
                )
                OR EXISTS (
                    SELECT 1 FROM public.patient_associations pa
                    WHERE pa.patient_user_id = patient_profiles.user_id
                      AND pa.institution_id = public.app_institution_id()
                )
            )
        )
        """,
    ),
    (
        "patient_profiles",
        "rt_patient_profiles_insert",
        """
        FOR INSERT TO pramaansetu_runtime
        WITH CHECK (
            public.app_request_active() AND public.app_auth_stage() = 'auth_op'
        )
        """,
    ),
    (
        "patient_profiles",
        "rt_patient_profiles_update",
        """
        FOR UPDATE TO pramaansetu_runtime
        USING (public.app_request_active() AND user_id = public.app_actor_id())
        WITH CHECK (public.app_request_active() AND user_id = public.app_actor_id())
        """,
    ),
    # 4. doctor_profiles
    (
        "doctor_profiles",
        "rt_doctor_profiles_select",
        """
        FOR SELECT TO pramaansetu_runtime
        USING (
            public.app_request_active() AND (
                public.app_auth_stage() = 'auth_op'
                OR public.app_actor_role() = 'SUPER_ADMIN'
                OR user_id = public.app_actor_id()
                OR verification_status = 'VERIFIED'
                OR affiliated_institution_id = public.app_institution_id()
            )
        )
        """,
    ),
    (
        "doctor_profiles",
        "rt_doctor_profiles_insert",
        """
        FOR INSERT TO pramaansetu_runtime
        WITH CHECK (
            public.app_request_active() AND public.app_auth_stage() = 'auth_op'
        )
        """,
    ),
    (
        "doctor_profiles",
        "rt_doctor_profiles_update",
        """
        FOR UPDATE TO pramaansetu_runtime
        USING (
            public.app_request_active() AND (
                public.app_actor_role() = 'SUPER_ADMIN' OR user_id = public.app_actor_id()
            )
        )
        WITH CHECK (
            public.app_request_active() AND (
                public.app_actor_role() = 'SUPER_ADMIN' OR user_id = public.app_actor_id()
            )
        )
        """,
    ),
    # 5. institutions
    (
        "institutions",
        "rt_institutions_select",
        """
        FOR SELECT TO pramaansetu_runtime
        USING (
            public.app_request_active() AND (
                public.app_auth_stage() IN ('auth_op', 'public_verify')
                OR public.app_actor_role() = 'SUPER_ADMIN'
                OR approval_status = 'APPROVED'
                OR id = public.app_institution_id()
                OR created_by_user_id = public.app_actor_id()
            )
        )
        """,
    ),
    (
        "institutions",
        "rt_institutions_insert",
        """
        FOR INSERT TO pramaansetu_runtime
        WITH CHECK (
            public.app_request_active() AND public.app_auth_stage() = 'auth_op'
        )
        """,
    ),
    (
        "institutions",
        "rt_institutions_update",
        """
        FOR UPDATE TO pramaansetu_runtime
        USING (
            public.app_request_active() AND (
                public.app_actor_role() = 'SUPER_ADMIN' OR id = public.app_institution_id()
            )
        )
        WITH CHECK (
            public.app_request_active() AND (
                public.app_actor_role() = 'SUPER_ADMIN' OR id = public.app_institution_id()
            )
        )
        """,
    ),
    # 6. institution_memberships
    (
        "institution_memberships",
        "rt_institution_memberships_select",
        """
        FOR SELECT TO pramaansetu_runtime
        USING (
            public.app_request_active() AND (
                public.app_auth_stage() = 'auth_op'
                OR public.app_actor_role() = 'SUPER_ADMIN'
                OR user_id = public.app_actor_id()
                OR institution_id = public.app_institution_id()
                OR (
                    status = 'ACTIVE'
                    AND EXISTS (
                        SELECT 1 FROM public.institutions inst
                        WHERE inst.id = institution_memberships.institution_id
                          AND inst.approval_status = 'APPROVED'
                    )
                )
            )
        )
        """,
    ),
    (
        "institution_memberships",
        "rt_institution_memberships_insert",
        """
        FOR INSERT TO pramaansetu_runtime
        WITH CHECK (
            public.app_request_active() AND (
                public.app_auth_stage() = 'auth_op'
                OR public.app_actor_role() = 'SUPER_ADMIN'
            )
        )
        """,
    ),
    # 7. institution_documents
    (
        "institution_documents",
        "rt_institution_documents_select",
        """
        FOR SELECT TO pramaansetu_runtime
        USING (
            public.app_request_active() AND (
                public.app_actor_role() = 'SUPER_ADMIN'
                OR institution_id = public.app_institution_id()
            )
        )
        """,
    ),
    (
        "institution_documents",
        "rt_institution_documents_insert",
        """
        FOR INSERT TO pramaansetu_runtime
        WITH CHECK (
            public.app_request_active() AND (
                public.app_auth_stage() = 'auth_op'
                OR institution_id = public.app_institution_id()
            )
        )
        """,
    ),
    # 8. patient_associations
    (
        "patient_associations",
        "rt_patient_associations_select",
        """
        FOR SELECT TO pramaansetu_runtime
        USING (
            public.app_request_active() AND (
                public.app_actor_role() = 'SUPER_ADMIN'
                OR patient_user_id = public.app_actor_id()
                OR institution_id = public.app_institution_id()
            )
        )
        """,
    ),
    (
        "patient_associations",
        "rt_patient_associations_insert",
        """
        FOR INSERT TO pramaansetu_runtime
        WITH CHECK (
            public.app_request_active() AND institution_id = public.app_institution_id()
        )
        """,
    ),
    (
        "patient_associations",
        "rt_patient_associations_update",
        """
        FOR UPDATE TO pramaansetu_runtime
        USING (
            public.app_request_active() AND institution_id = public.app_institution_id()
        )
        WITH CHECK (
            public.app_request_active() AND institution_id = public.app_institution_id()
        )
        """,
    ),
    # 9. report_requests
    (
        "report_requests",
        "rt_report_requests_select",
        """
        FOR SELECT TO pramaansetu_runtime
        USING (
            public.app_request_active() AND (
                public.app_actor_role() = 'SUPER_ADMIN'
                OR patient_user_id = public.app_actor_id()
                OR institution_id = public.app_institution_id()
            )
        )
        """,
    ),
    (
        "report_requests",
        "rt_report_requests_insert",
        """
        FOR INSERT TO pramaansetu_runtime
        WITH CHECK (
            public.app_request_active() AND patient_user_id = public.app_actor_id()
        )
        """,
    ),
    (
        "report_requests",
        "rt_report_requests_update",
        """
        FOR UPDATE TO pramaansetu_runtime
        USING (
            public.app_request_active() AND institution_id = public.app_institution_id()
        )
        WITH CHECK (
            public.app_request_active() AND institution_id = public.app_institution_id()
        )
        """,
    ),
    # 10. medical_reports
    (
        "medical_reports",
        "rt_medical_reports_select",
        """
        FOR SELECT TO pramaansetu_runtime
        USING (
            public.app_request_active() AND (
                public.app_auth_stage() = 'public_verify'
                OR public.app_actor_role() = 'SUPER_ADMIN'
                OR patient_user_id = public.app_actor_id()
                OR institution_id = public.app_institution_id()
                OR EXISTS (
                    SELECT 1 FROM public.sharing_grants sg
                    WHERE sg.report_id = medical_reports.id
                      AND sg.grantee_user_id = public.app_actor_id()
                )
            )
        )
        """,
    ),
    (
        "medical_reports",
        "rt_medical_reports_insert",
        """
        FOR INSERT TO pramaansetu_runtime
        WITH CHECK (
            public.app_request_active() AND institution_id = public.app_institution_id()
        )
        """,
    ),
    (
        "medical_reports",
        "rt_medical_reports_update",
        """
        FOR UPDATE TO pramaansetu_runtime
        USING (
            public.app_request_active() AND institution_id = public.app_institution_id()
        )
        WITH CHECK (
            public.app_request_active() AND institution_id = public.app_institution_id()
        )
        """,
    ),
    # 11. report_versions
    (
        "report_versions",
        "rt_report_versions_select",
        """
        FOR SELECT TO pramaansetu_runtime
        USING (
            public.app_request_active() AND (
                public.app_auth_stage() = 'public_verify'
                OR public.app_actor_role() = 'SUPER_ADMIN'
                OR EXISTS (
                    SELECT 1 FROM public.medical_reports mr
                    WHERE mr.id = report_versions.report_id
                      AND (
                          mr.patient_user_id = public.app_actor_id()
                          OR mr.institution_id = public.app_institution_id()
                          OR EXISTS (
                              SELECT 1 FROM public.sharing_grants sg
                              WHERE sg.report_id = mr.id
                                AND sg.grantee_user_id = public.app_actor_id()
                          )
                      )
                )
            )
        )
        """,
    ),
    (
        "report_versions",
        "rt_report_versions_insert",
        """
        FOR INSERT TO pramaansetu_runtime
        WITH CHECK (
            public.app_request_active() AND EXISTS (
                SELECT 1 FROM public.medical_reports mr
                WHERE mr.id = report_versions.report_id
                  AND mr.institution_id = public.app_institution_id()
            )
        )
        """,
    ),
    (
        "report_versions",
        "rt_report_versions_update",
        """
        FOR UPDATE TO pramaansetu_runtime
        USING (
            public.app_request_active() AND EXISTS (
                SELECT 1 FROM public.medical_reports mr
                WHERE mr.id = report_versions.report_id
                  AND mr.institution_id = public.app_institution_id()
            )
        )
        WITH CHECK (
            public.app_request_active() AND EXISTS (
                SELECT 1 FROM public.medical_reports mr
                WHERE mr.id = report_versions.report_id
                  AND mr.institution_id = public.app_institution_id()
            )
        )
        """,
    ),
    # 12. blockchain_transactions
    (
        "blockchain_transactions",
        "rt_blockchain_transactions_select",
        """
        FOR SELECT TO pramaansetu_runtime
        USING (
            public.app_request_active() AND (
                public.app_auth_stage() = 'public_verify'
                OR public.app_actor_role() = 'SUPER_ADMIN'
                OR related_institution_id = public.app_institution_id()
            )
        )
        """,
    ),
    (
        "blockchain_transactions",
        "rt_blockchain_transactions_insert",
        """
        FOR INSERT TO pramaansetu_runtime
        WITH CHECK (
            public.app_request_active() AND (
                public.app_actor_role() = 'SUPER_ADMIN'
                OR related_institution_id = public.app_institution_id()
            )
        )
        """,
    ),
    (
        "blockchain_transactions",
        "rt_blockchain_transactions_update",
        """
        FOR UPDATE TO pramaansetu_runtime
        USING (
            public.app_request_active() AND (
                public.app_actor_role() = 'SUPER_ADMIN'
                OR related_institution_id = public.app_institution_id()
            )
        )
        WITH CHECK (
            public.app_request_active() AND (
                public.app_actor_role() = 'SUPER_ADMIN'
                OR related_institution_id = public.app_institution_id()
            )
        )
        """,
    ),
    # 13. sharing_grants
    (
        "sharing_grants",
        "rt_sharing_grants_select",
        """
        FOR SELECT TO pramaansetu_runtime
        USING (
            public.app_request_active() AND (
                public.app_actor_role() = 'SUPER_ADMIN'
                OR patient_user_id = public.app_actor_id()
                OR grantee_user_id = public.app_actor_id()
            )
        )
        """,
    ),
    (
        "sharing_grants",
        "rt_sharing_grants_insert",
        """
        FOR INSERT TO pramaansetu_runtime
        WITH CHECK (
            public.app_request_active() AND patient_user_id = public.app_actor_id()
        )
        """,
    ),
    (
        "sharing_grants",
        "rt_sharing_grants_update",
        """
        FOR UPDATE TO pramaansetu_runtime
        USING (
            public.app_request_active() AND (
                patient_user_id = public.app_actor_id()
                OR grantee_user_id = public.app_actor_id()
            )
        )
        WITH CHECK (
            public.app_request_active() AND (
                patient_user_id = public.app_actor_id()
                OR grantee_user_id = public.app_actor_id()
            )
        )
        """,
    ),
    # 14. access_requests
    (
        "access_requests",
        "rt_access_requests_select",
        """
        FOR SELECT TO pramaansetu_runtime
        USING (
            public.app_request_active() AND (
                public.app_actor_role() = 'SUPER_ADMIN'
                OR patient_user_id = public.app_actor_id()
                OR requester_doctor_id = public.app_actor_id()
            )
        )
        """,
    ),
    (
        "access_requests",
        "rt_access_requests_insert",
        """
        FOR INSERT TO pramaansetu_runtime
        WITH CHECK (
            public.app_request_active() AND requester_doctor_id = public.app_actor_id()
        )
        """,
    ),
    (
        "access_requests",
        "rt_access_requests_update",
        """
        FOR UPDATE TO pramaansetu_runtime
        USING (
            public.app_request_active() AND (
                patient_user_id = public.app_actor_id()
                OR requester_doctor_id = public.app_actor_id()
            )
        )
        WITH CHECK (
            public.app_request_active() AND (
                patient_user_id = public.app_actor_id()
                OR requester_doctor_id = public.app_actor_id()
            )
        )
        """,
    ),
    # 15. report_access_events (append-only)
    (
        "report_access_events",
        "rt_report_access_events_select",
        """
        FOR SELECT TO pramaansetu_runtime
        USING (
            public.app_request_active() AND (
                public.app_actor_role() = 'SUPER_ADMIN'
                OR actor_user_id = public.app_actor_id()
                OR institution_id = public.app_institution_id()
                OR EXISTS (
                    SELECT 1 FROM public.medical_reports mr
                    WHERE mr.id = report_access_events.report_id
                      AND mr.patient_user_id = public.app_actor_id()
                )
            )
        )
        """,
    ),
    (
        "report_access_events",
        "rt_report_access_events_insert",
        """
        FOR INSERT TO pramaansetu_runtime
        WITH CHECK (
            public.app_request_active() AND actor_user_id = public.app_actor_id()
        )
        """,
    ),
    # 16. verification_events (append-only)
    (
        "verification_events",
        "rt_verification_events_select",
        """
        FOR SELECT TO pramaansetu_runtime
        USING (
            public.app_request_active() AND (
                public.app_actor_role() = 'SUPER_ADMIN'
                OR verifier_actor_id = public.app_actor_id()
            )
        )
        """,
    ),
    (
        "verification_events",
        "rt_verification_events_insert",
        """
        FOR INSERT TO pramaansetu_runtime
        WITH CHECK (public.app_request_active())
        """,
    ),
    # 17. notifications
    (
        "notifications",
        "rt_notifications_select",
        """
        FOR SELECT TO pramaansetu_runtime
        USING (
            public.app_request_active() AND (
                recipient_user_id = public.app_actor_id()
                OR public.app_actor_role() = 'SUPER_ADMIN'
            )
        )
        """,
    ),
    (
        "notifications",
        "rt_notifications_insert",
        """
        FOR INSERT TO pramaansetu_runtime
        WITH CHECK (public.app_request_active())
        """,
    ),
    (
        "notifications",
        "rt_notifications_update",
        """
        FOR UPDATE TO pramaansetu_runtime
        USING (
            public.app_request_active() AND recipient_user_id = public.app_actor_id()
        )
        WITH CHECK (
            public.app_request_active() AND recipient_user_id = public.app_actor_id()
        )
        """,
    ),
    # 18. audit_events (append-only)
    (
        "audit_events",
        "rt_audit_events_select",
        """
        FOR SELECT TO pramaansetu_runtime
        USING (
            public.app_request_active() AND (
                public.app_actor_role() = 'SUPER_ADMIN'
                OR actor_user_id = public.app_actor_id()
            )
        )
        """,
    ),
    (
        "audit_events",
        "rt_audit_events_insert",
        """
        FOR INSERT TO pramaansetu_runtime
        WITH CHECK (public.app_request_active())
        """,
    ),
]


def upgrade() -> None:
    if op.get_bind().dialect.name != "postgresql":
        return

    op.execute(
        """
        CREATE OR REPLACE FUNCTION public.app_request_active()
        RETURNS boolean
        LANGUAGE sql
        STABLE
        AS $$
            SELECT current_setting('app.request_ctx', true) = 'active';
        $$;

        CREATE OR REPLACE FUNCTION public.app_auth_stage()
        RETURNS text
        LANGUAGE sql
        STABLE
        AS $$
            SELECT coalesce(current_setting('app.auth_stage', true), '');
        $$;

        CREATE OR REPLACE FUNCTION public.app_actor_role()
        RETURNS text
        LANGUAGE sql
        STABLE
        AS $$
            SELECT coalesce(current_setting('app.actor_role', true), '');
        $$;

        CREATE OR REPLACE FUNCTION public.app_actor_id()
        RETURNS uuid
        LANGUAGE sql
        STABLE
        AS $$
            SELECT NULLIF(current_setting('app.actor_user_id', true), '')::uuid;
        $$;

        CREATE OR REPLACE FUNCTION public.app_institution_id()
        RETURNS uuid
        LANGUAGE sql
        STABLE
        AS $$
            SELECT NULLIF(current_setting('app.institution_id', true), '')::uuid;
        $$;
        """
    )

    for table_name, policy_name, policy_sql in POLICY_DEFS:
        op.execute(f'DROP POLICY IF EXISTS "{policy_name}" ON public."{table_name}";')
        op.execute(
            f'CREATE POLICY "{policy_name}" ON public."{table_name}" {policy_sql};'
        )


def downgrade() -> None:
    if op.get_bind().dialect.name != "postgresql":
        return

    for table_name, policy_name, _ in POLICY_DEFS:
        op.execute(f'DROP POLICY IF EXISTS "{policy_name}" ON public."{table_name}";')

    op.execute("DROP FUNCTION IF EXISTS public.app_institution_id();")
    op.execute("DROP FUNCTION IF EXISTS public.app_actor_id();")
    op.execute("DROP FUNCTION IF EXISTS public.app_actor_role();")
    op.execute("DROP FUNCTION IF EXISTS public.app_auth_stage();")
    op.execute("DROP FUNCTION IF EXISTS public.app_request_active();")
