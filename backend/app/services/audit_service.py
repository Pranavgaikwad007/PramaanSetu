"""Append-oriented security and governance audit helper."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.logging import correlation_id_ctx
from app.core.security import hash_client_ip
from app.models.enums import AuditOutcome
from app.models.monitoring import AuditEvent


def record_audit_event(
    db: Session,
    *,
    actor_user_id: UUID | None,
    actor_role: str,
    action: str,
    resource_type: str,
    resource_id: str,
    outcome: AuditOutcome = AuditOutcome.SUCCESS,
    client_ip: str | None = None,
    metadata: dict[str, Any] | None = None,
) -> AuditEvent:
    """Persist an append-only audit trail entry within the current transaction."""
    event = AuditEvent(
        actor_user_id=actor_user_id,
        actor_role=actor_role,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        outcome=outcome,
        correlation_id=correlation_id_ctx.get(),
        ip_address_hash=hash_client_ip(client_ip),
        metadata_json=metadata or {},
    )
    db.add(event)
    return event
