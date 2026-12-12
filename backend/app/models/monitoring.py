"""Verification telemetry, user notifications, and append-oriented audit ORM models."""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING, Any
from uuid import UUID

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    String,
    Text,
    Uuid,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import (
    JSONB_TYPE,
    Base,
    CreatedAtMixin,
    UUIDPrimaryKeyMixin,
    utc_now,
)
from app.models.enums import AuditOutcome, NotificationCategory, VerificationMethod

if TYPE_CHECKING:
    from app.models.identity import Profile
    from app.models.reports import MedicalReport, ReportVersion


class VerificationEvent(UUIDPrimaryKeyMixin, Base):
    """Records public/assisted verification attempts and outcomes without exposing PII."""

    __tablename__ = "verification_events"
    __table_args__ = (
        CheckConstraint(
            "file_hash_checked IS NULL OR length(file_hash_checked) = 64",
            name="verification_events_hash_len",
        ),
        Index("ix_verification_events_verif_id_time", "verification_id_input", "verified_at"),
        Index("ix_verification_events_report_time", "report_id", "verified_at"),
    )

    report_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("medical_reports.id", ondelete="RESTRICT"),
        nullable=True,
    )
    report_version_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("report_versions.id", ondelete="RESTRICT"),
        nullable=True,
    )
    verification_id_input: Mapped[str] = mapped_column(String(64), nullable=False)
    verification_method: Mapped[VerificationMethod] = mapped_column(
        Enum(VerificationMethod, native_enum=False, length=24, create_constraint=True),
        nullable=False,
    )
    verdict: Mapped[str] = mapped_column(String(48), nullable=False)
    file_hash_checked: Mapped[str | None] = mapped_column(String(64), nullable=True)
    file_integrity_checked: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default=text("false"),
    )
    issuer_trusted: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    verifier_actor_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("profiles.id", ondelete="SET NULL"),
        nullable=True,
    )
    ip_address_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
    correlation_id: Mapped[str] = mapped_column(String(64), nullable=False)
    verified_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        server_default=func.now(),
    )

    report: Mapped[MedicalReport | None] = relationship(
        back_populates="verification_events",
        foreign_keys=[report_id],
    )
    report_version: Mapped[ReportVersion | None] = relationship(
        back_populates="verification_events",
        foreign_keys=[report_version_id],
    )


class Notification(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """User-facing activity notifications across patient, doctor, institution, and admin portals."""

    __tablename__ = "notifications"
    __table_args__ = (
        Index(
            "ix_notifications_recipient_unread_created",
            "recipient_user_id",
            "is_read",
            "created_at",
        ),
    )

    recipient_user_id: Mapped[UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="RESTRICT"),
        nullable=False,
    )
    category: Mapped[NotificationCategory] = mapped_column(
        Enum(NotificationCategory, native_enum=False, length=24, create_constraint=True),
        nullable=False,
    )
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    resource_type: Mapped[str | None] = mapped_column(String(60), nullable=True)
    resource_id: Mapped[UUID | None] = mapped_column(Uuid(as_uuid=True), nullable=True)
    is_read: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default=text("false"),
    )
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    recipient: Mapped[Profile] = relationship(
        back_populates="notifications",
        foreign_keys=[recipient_user_id],
    )


class AuditEvent(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """Append-oriented security and governance audit trail."""

    __tablename__ = "audit_events"
    __table_args__ = (
        CheckConstraint(
            "ip_address_hash IS NULL OR length(ip_address_hash) = 64",
            name="audit_events_ip_hash_len",
        ),
        Index("ix_audit_events_actor_created", "actor_user_id", "created_at"),
        Index("ix_audit_events_resource_created", "resource_type", "resource_id", "created_at"),
        Index("ix_audit_events_action_outcome_created", "action", "outcome", "created_at"),
    )

    actor_user_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("profiles.id", ondelete="SET NULL"),
        nullable=True,
    )
    actor_role: Mapped[str] = mapped_column(String(40), nullable=False)
    action: Mapped[str] = mapped_column(String(100), nullable=False)
    resource_type: Mapped[str] = mapped_column(String(60), nullable=False)
    resource_id: Mapped[str] = mapped_column(String(100), nullable=False)
    outcome: Mapped[AuditOutcome] = mapped_column(
        Enum(AuditOutcome, native_enum=False, length=20, create_constraint=True),
        nullable=False,
    )
    correlation_id: Mapped[str] = mapped_column(String(64), nullable=False)
    ip_address_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
    metadata_json: Mapped[dict[str, Any]] = mapped_column(
        JSONB_TYPE,
        nullable=False,
        default=dict,
        server_default=text("'{}'"),
    )

    actor: Mapped[Profile | None] = relationship(
        back_populates="audit_events",
        foreign_keys=[actor_user_id],
    )
