"""Audit trail inspection endpoints with strict role isolation."""

from __future__ import annotations

import math
from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import func, select

from app.api.dependencies import CurrentUser, DbSession
from app.models.enums import AuditOutcome, UserRoleType
from app.models.monitoring import AuditEvent
from app.schemas.common import ErrorEnvelope, PaginatedResponse, PaginationMeta
from app.schemas.domain import AuditEventOut

router = APIRouter(prefix="/audit", tags=["audit"])


@router.get(
    "/events",
    response_model=PaginatedResponse[AuditEventOut],
    responses={401: {"model": ErrorEnvelope}},
    summary="Inspect audit events (global for SUPER_ADMIN, self-scoped otherwise)",
)
def list_audit_events(
    current_user: CurrentUser,
    db: DbSession,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 25,
    action: str | None = None,
    outcome: AuditOutcome | None = None,
) -> PaginatedResponse[AuditEventOut]:
    is_admin = UserRoleType.SUPER_ADMIN.value in current_user.roles
    base = select(AuditEvent)
    count_stmt = select(func.count(AuditEvent.id))

    if not is_admin:
        base = base.where(AuditEvent.actor_user_id == current_user.user_id)
        count_stmt = count_stmt.where(AuditEvent.actor_user_id == current_user.user_id)

    if action and action.strip():
        term = f"%{action.strip().lower()}%"
        base = base.where(func.lower(AuditEvent.action).like(term))
        count_stmt = count_stmt.where(func.lower(AuditEvent.action).like(term))

    if outcome is not None:
        base = base.where(AuditEvent.outcome == outcome)
        count_stmt = count_stmt.where(AuditEvent.outcome == outcome)

    total_items = int(db.scalar(count_stmt) or 0)
    total_pages = math.ceil(total_items / page_size) if total_items else 0
    rows = db.scalars(
        base.order_by(AuditEvent.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
    ).all()

    return PaginatedResponse(
        items=[AuditEventOut.model_validate(r) for r in rows],
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total_items=total_items,
            total_pages=total_pages,
        ),
    )
