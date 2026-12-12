"""Consent access requests and time-limited sharing grant ORM models."""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin
from app.models.enums import AccessRequestStatus, SharingGrantStatus, SharingGrantType

if TYPE_CHECKING:
    from app.models.identity import Profile
    from app.models.institutions import Institution
    from app.models.reports import MedicalReport


class AccessRequest(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Doctor-initiated access request requiring explicit patient approval."""

    __tablename__ = "access_requests"
    __table_args__ = (
        CheckConstraint(
            "requested_duration_hours > 0 AND requested_duration_hours <= 8760",
            name="access_requests_duration_range",
        ),
        CheckConstraint(
            "requester_doctor_id <> patient_user_id",
            name="access_requests_distinct_parties",
        ),
        Index(
            "ix_access_requests_patient_status_created",
            "patient_user_id",
            "status",
            "created_at",
        ),
        Index(
            "ix_access_requests_doctor_status_created",
            "requester_doctor_id",
            "status",
            "created_at",
        ),
    )

    requester_doctor_id: Mapped[UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="RESTRICT"),
        nullable=False,
    )
    patient_user_id: Mapped[UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="RESTRICT"),
        nullable=False,
    )
    report_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("medical_reports.id", ondelete="RESTRICT"),
        nullable=True,
    )
    institution_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("institutions.id", ondelete="SET NULL"),
        nullable=True,
    )
    purpose: Mapped[str] = mapped_column(Text, nullable=False)
    requested_duration_hours: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[AccessRequestStatus] = mapped_column(
        Enum(AccessRequestStatus, native_enum=False, length=24, create_constraint=True),
        nullable=False,
        default=AccessRequestStatus.PENDING,
    )
    patient_response_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    responded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    requester_doctor: Mapped[Profile] = relationship(
        back_populates="doctor_access_requests",
        foreign_keys=[requester_doctor_id],
    )
    patient: Mapped[Profile] = relationship(
        back_populates="patient_access_requests",
        foreign_keys=[patient_user_id],
    )
    report: Mapped[MedicalReport | None] = relationship(
        back_populates="access_requests",
        foreign_keys=[report_id],
    )
    institution: Mapped[Institution | None] = relationship(
        back_populates="access_requests",
        foreign_keys=[institution_id],
    )
    resulting_grants: Mapped[list[SharingGrant]] = relationship(
        back_populates="source_access_request",
        foreign_keys="SharingGrant.source_access_request_id",
    )


class SharingGrant(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Time-limited, revocable patient consent grant storing token digests instead of secrets."""

    __tablename__ = "sharing_grants"
    __table_args__ = (
        CheckConstraint("expires_at > valid_from", name="sharing_grants_valid_window"),
        CheckConstraint("view_count >= 0", name="sharing_grants_view_count_non_neg"),
        CheckConstraint(
            "max_views IS NULL OR max_views > 0",
            name="sharing_grants_max_views_pos",
        ),
        CheckConstraint(
            "share_token_digest IS NULL OR length(share_token_digest) = 64",
            name="sharing_grants_token_digest_len",
        ),
        CheckConstraint(
            "grantee_user_id IS NOT NULL OR share_token_digest IS NOT NULL",
            name="sharing_grants_recipient_or_digest_req",
        ),
        Index(
            "ix_sharing_grants_patient_status_expires",
            "patient_user_id",
            "status",
            "expires_at",
        ),
        Index(
            "ix_sharing_grants_grantee_status_expires",
            "grantee_user_id",
            "status",
            "expires_at",
        ),
    )

    report_id: Mapped[UUID] = mapped_column(
        ForeignKey("medical_reports.id", ondelete="RESTRICT"),
        nullable=False,
    )
    patient_user_id: Mapped[UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="RESTRICT"),
        nullable=False,
    )
    grantee_user_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("profiles.id", ondelete="RESTRICT"),
        nullable=True,
    )
    source_access_request_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("access_requests.id", ondelete="RESTRICT"),
        nullable=True,
    )
    grant_type: Mapped[SharingGrantType] = mapped_column(
        Enum(SharingGrantType, native_enum=False, length=32, create_constraint=True),
        nullable=False,
    )
    share_token_digest: Mapped[str | None] = mapped_column(
        String(64),
        unique=True,
        nullable=True,
    )
    can_view: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
        server_default=text("true"),
    )
    can_download: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
        server_default=text("true"),
    )
    max_views: Mapped[int | None] = mapped_column(Integer, nullable=True)
    view_count: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default=text("0"),
    )
    status: Mapped[SharingGrantStatus] = mapped_column(
        Enum(SharingGrantStatus, native_enum=False, length=24, create_constraint=True),
        nullable=False,
        default=SharingGrantStatus.ACTIVE,
    )
    valid_from: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    report: Mapped[MedicalReport] = relationship(
        back_populates="sharing_grants",
        foreign_keys=[report_id],
    )
    patient: Mapped[Profile] = relationship(
        back_populates="patient_sharing_grants",
        foreign_keys=[patient_user_id],
    )
    grantee: Mapped[Profile | None] = relationship(
        back_populates="received_sharing_grants",
        foreign_keys=[grantee_user_id],
    )
    source_access_request: Mapped[AccessRequest | None] = relationship(
        back_populates="resulting_grants",
        foreign_keys=[source_access_request_id],
    )
