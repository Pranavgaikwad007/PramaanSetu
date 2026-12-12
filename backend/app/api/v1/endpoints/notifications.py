"""User notification endpoints (fail-closed until Phases 3 and 8)."""

from uuid import UUID

from fastapi import APIRouter

from app.api.dependencies import CurrentUser
from app.core.exceptions import NotImplementedPhaseError
from app.schemas.common import ErrorEnvelope, MessageResponse
from app.schemas.domain import NotificationOut

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get(
    "",
    response_model=list[NotificationOut],
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="List notifications for current user (Phase 8)",
)
def list_notifications(current_user: CurrentUser) -> list[NotificationOut]:
    raise NotImplementedPhaseError("Notifications listing requires Phase 8.")


@router.patch(
    "/{notification_id}/read",
    response_model=MessageResponse,
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="Mark notification as read (Phase 8)",
)
def mark_notification_read(notification_id: UUID, current_user: CurrentUser) -> MessageResponse:
    raise NotImplementedPhaseError("Notification updates require Phase 8.")
