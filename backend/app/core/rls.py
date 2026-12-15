"""PostgreSQL transaction-local RLS context helpers for least-privilege runtime role."""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import text
from sqlalchemy.orm import Session


def apply_pg_rls_context(
    db: Session,
    *,
    actor_user_id: UUID | None = None,
    actor_role: str | None = None,
    institution_id: UUID | None = None,
    auth_stage: str = "authenticated",
) -> None:
    """Bind transaction-local (`SET LOCAL`) RLS context variables in PostgreSQL.

    No-ops on non-PostgreSQL dialects (e.g. isolated SQLite unit tests).
    All settings clear automatically on transaction commit or rollback.
    """
    bind = db.get_bind()
    if bind is None or bind.dialect.name != "postgresql":
        return

    db.execute(
        text(
            "SELECT "
            "set_config('app.request_ctx', 'active', true), "
            "set_config('app.auth_stage', :stage, true), "
            "set_config('app.actor_user_id', :uid, true), "
            "set_config('app.actor_role', :role, true), "
            "set_config('app.institution_id', :inst, true)"
        ),
        {
            "stage": auth_stage,
            "uid": str(actor_user_id) if actor_user_id else "",
            "role": actor_role or "",
            "inst": str(institution_id) if institution_id else "",
        },
    )
