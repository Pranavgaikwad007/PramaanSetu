"""Monitoring, verification telemetry, notification, and audit event repositories."""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.models.blockchain import BlockchainTransaction
from app.models.monitoring import AuditEvent, Notification, VerificationEvent
from app.repositories.base import BaseRepository


class BlockchainTransactionRepository(BaseRepository[BlockchainTransaction]):
    def __init__(self, session: Session) -> None:
        super().__init__(session, BlockchainTransaction)


class VerificationEventRepository(BaseRepository[VerificationEvent]):
    def __init__(self, session: Session) -> None:
        super().__init__(session, VerificationEvent)


class NotificationRepository(BaseRepository[Notification]):
    def __init__(self, session: Session) -> None:
        super().__init__(session, Notification)


class AuditEventRepository(BaseRepository[AuditEvent]):
    def __init__(self, session: Session) -> None:
        super().__init__(session, AuditEvent)
