"""User notification endpoints backed by PostgreSQL."""

from __future__ import annotations

from datetime import UTC, datetime
from uuid import UUID

from fastapi import APIRouter
from sqlalchemy import select

from app.api.dependencies import CurrentUser, DbSession
from app.core.exceptions import NotFoundError
from app.models.monitoring import Notification
from app.schemas.common import ErrorEnvelope, MessageResponse
from app.schemas.domain import NotificationOut

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get(
    "",
    response_model=list[NotificationOut],
    responses={401: {"model": ErrorEnvelope}},
    summary="List notifications strictly for authenticated user",
)
def list_notifications(current_user: CurrentUser, db: DbSession) -> list[NotificationOut]:
    rows = db.scalars(
        select(Notification)
        .where(Notification.recipient_user_id == current_user.user_id)
        .order_by(Notification.created_at.desc())
        .limit(50)
    ).all()
    return [NotificationOut.model_validate(n) for n in rows]


@router.patch(
    "/{notification_id}/read",
    response_model=MessageResponse,
    responses={401: {"model": ErrorEnvelope}, 404: {"model": ErrorEnvelope}},
    summary="Mark user notification as read",
)
def mark_notification_read(
    notification_id: UUID,
    current_user: CurrentUser,
    db: DbSession,
) -> MessageResponse:
    notif = db.scalar(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.recipient_user_id == current_user.user_id,
        )
    )
    if notif is None:
        raise NotFoundError(
            code="NOTIFICATION_NOT_FOUND",
            message="Notification was not found for your account.",
        )
    notif.is_read = True
    notif.read_at = datetime.now(UTC)
    db.flush()
    return MessageResponse(status="ok", message="Notification marked as read.")
