"""Medical reports and immutable version metadata ORM models."""

from __future__ import annotations

from datetime import date, datetime
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, CreatedAtMixin, TimestampMixin, UUIDPrimaryKeyMixin
from app.models.enums import (
    AnchorStatus,
    ReportAccessEventType,
    ReportLifecycleStatus,
    ReportRequestStatus,
    VersionStatus,
)

if TYPE_CHECKING:
    from app.models.blockchain import BlockchainTransaction
    from app.models.identity import Profile
    from app.models.institutions import Institution
    from app.models.monitoring import VerificationEvent
    from app.models.sharing import AccessRequest, SharingGrant


class MedicalReport(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Logical medical report header across immutable report versions."""

    __tablename__ = "medical_reports"
    __table_args__ = (
        CheckConstraint("length(trim(verification_id)) >= 8", name="medical_reports_verif_id_len"),
        CheckConstraint("length(trim(report_title)) >= 2", name="medical_reports_title_len"),
        Index(
            "ix_medical_reports_patient_status_created",
            "patient_user_id",
            "lifecycle_status",
            "created_at",
        ),
        Index(
            "ix_medical_reports_inst_status_created",
            "institution_id",
            "lifecycle_status",
            "created_at",
        ),
    )

    verification_id: Mapped[str] = mapped_column(String(36), unique=True, nullable=False)
    patient_user_id: Mapped[UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="RESTRICT"),
        nullable=False,
    )
    institution_id: Mapped[UUID] = mapped_column(
        ForeignKey("institutions.id", ondelete="RESTRICT"),
        nullable=False,
    )
    issued_by_user_id: Mapped[UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="RESTRICT"),
        nullable=False,
    )
    report_category: Mapped[str] = mapped_column(String(80), nullable=False)
    report_title: Mapped[str] = mapped_column(String(255), nullable=False)
    reference_number: Mapped[str | None] = mapped_column(String(100), nullable=True)
    report_date: Mapped[date] = mapped_column(Date, nullable=False)
    current_version_id: Mapped[UUID | None] = mapped_column(
        ForeignKey(
            "report_versions.id",
            name="fk_medical_reports_current_version_id",
            ondelete="SET NULL",
            use_alter=True,
        ),
        nullable=True,
    )
    lifecycle_status: Mapped[ReportLifecycleStatus] = mapped_column(
        Enum(ReportLifecycleStatus, native_enum=False, length=24, create_constraint=True),
        nullable=False,
        default=ReportLifecycleStatus.DRAFT,
    )
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    revocation_reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Relationships
    patient: Mapped[Profile] = relationship(
        back_populates="patient_reports",
        foreign_keys=[patient_user_id],
    )
    institution: Mapped[Institution] = relationship(
        back_populates="reports",
        foreign_keys=[institution_id],
    )
    issued_by: Mapped[Profile] = relationship(
        back_populates="issued_reports",
        foreign_keys=[issued_by_user_id],
    )
    versions: Mapped[list[ReportVersion]] = relationship(
        back_populates="report",
        foreign_keys="ReportVersion.report_id",
        order_by="ReportVersion.version_number",
    )
    current_version: Mapped[ReportVersion | None] = relationship(
        foreign_keys=[current_version_id],
        post_update=True,
    )
    access_requests: Mapped[list[AccessRequest]] = relationship(
        back_populates="report",
        foreign_keys="AccessRequest.report_id",
    )
    sharing_grants: Mapped[list[SharingGrant]] = relationship(
        back_populates="report",
        foreign_keys="SharingGrant.report_id",
    )
    verification_events: Mapped[list[VerificationEvent]] = relationship(
        back_populates="report",
        foreign_keys="VerificationEvent.report_id",
    )


class ReportVersion(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """Append-only report version storing hashes, wrapped DEK, and storage pointers."""

    __tablename__ = "report_versions"
    __table_args__ = (
        UniqueConstraint(
            "report_id",
            "version_number",
            name="uq_report_versions_report_version_num",
        ),
        CheckConstraint("version_number >= 1", name="report_versions_version_num_min"),
        CheckConstraint("file_size_bytes > 0", name="report_versions_file_size_pos"),
        CheckConstraint("length(document_sha256) = 64", name="report_versions_sha256_len"),
        CheckConstraint("length(commitment_salt_hex) = 64", name="report_versions_salt_len"),
        CheckConstraint(
            "length(onchain_commitment_hex) = 66",
            name="report_versions_commitment_len",
        ),
        CheckConstraint("key_version >= 1", name="report_versions_key_version_min"),
        Index("ix_report_versions_anchor_status_created", "anchor_status", "created_at"),
    )

    report_id: Mapped[UUID] = mapped_column(
        ForeignKey("medical_reports.id", ondelete="RESTRICT"),
        nullable=False,
    )
    version_number: Mapped[int] = mapped_column(Integer, nullable=False)
    supersedes_version_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("report_versions.id", ondelete="RESTRICT"),
        nullable=True,
    )
    storage_bucket: Mapped[str] = mapped_column(String(120), nullable=False)
    storage_object_path: Mapped[str] = mapped_column(Text, unique=True, nullable=False)
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    mime_type: Mapped[str] = mapped_column(String(120), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(BigInteger, nullable=False)
    document_sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    commitment_salt_hex: Mapped[str] = mapped_column(String(64), nullable=False)
    onchain_commitment_hex: Mapped[str] = mapped_column(String(66), unique=True, nullable=False)
    wrapped_dek_b64: Mapped[str] = mapped_column(Text, nullable=False)
    encryption_iv_b64: Mapped[str] = mapped_column(Text, nullable=False)
    encryption_tag_b64: Mapped[str] = mapped_column(Text, nullable=False)
    key_version: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=1,
        server_default=text("1"),
    )
    anchor_status: Mapped[AnchorStatus] = mapped_column(
        Enum(AnchorStatus, native_enum=False, length=24, create_constraint=True),
        nullable=False,
        default=AnchorStatus.PENDING,
    )
    version_status: Mapped[VersionStatus] = mapped_column(
        Enum(VersionStatus, native_enum=False, length=24, create_constraint=True),
        nullable=False,
        default=VersionStatus.ACTIVE,
    )
    correction_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by_user_id: Mapped[UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="RESTRICT"),
        nullable=False,
    )

    report: Mapped[MedicalReport] = relationship(
        back_populates="versions",
        foreign_keys=[report_id],
    )
    supersedes_version: Mapped[ReportVersion | None] = relationship(
        remote_side="ReportVersion.id",
        foreign_keys=[supersedes_version_id],
    )
    blockchain_transactions: Mapped[list[BlockchainTransaction]] = relationship(
        back_populates="report_version",
        foreign_keys="BlockchainTransaction.related_report_version_id",
    )
    verification_events: Mapped[list[VerificationEvent]] = relationship(
        back_populates="report_version",
        foreign_keys="VerificationEvent.report_version_id",
    )


class ReportRequest(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Patient-to-institution report issuance request (distinct from doctor access_requests)."""

    __tablename__ = "report_requests"
    __table_args__ = (
        CheckConstraint(
            "length(trim(report_type)) >= 2",
            name="report_requests_report_type_min_len",
        ),
        CheckConstraint(
            "status <> 'FULFILLED' OR linked_report_id IS NOT NULL",
            name="report_requests_fulfilled_requires_report",
        ),
        Index(
            "ix_report_requests_inst_status_created",
            "institution_id",
            "status",
            "created_at",
        ),
        Index(
            "ix_report_requests_patient_status_created",
            "patient_user_id",
            "status",
            "created_at",
        ),
    )

    patient_user_id: Mapped[UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="RESTRICT"),
        nullable=False,
    )
    institution_id: Mapped[UUID] = mapped_column(
        ForeignKey("institutions.id", ondelete="RESTRICT"),
        nullable=False,
    )
    report_type: Mapped[str] = mapped_column(String(120), nullable=False)
    test_date: Mapped[date] = mapped_column(Date, nullable=False)
    reference_number: Mapped[str | None] = mapped_column(String(120), nullable=True)
    patient_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[ReportRequestStatus] = mapped_column(
        Enum(ReportRequestStatus, native_enum=False, length=24, create_constraint=True),
        nullable=False,
        default=ReportRequestStatus.PENDING,
    )
    status_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    linked_report_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("medical_reports.id", ondelete="RESTRICT"),
        nullable=True,
    )
    handled_by_user_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("profiles.id", ondelete="SET NULL"),
        nullable=True,
    )
    handled_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    patient: Mapped[Profile] = relationship(foreign_keys=[patient_user_id])
    institution: Mapped[Institution] = relationship(foreign_keys=[institution_id])
    linked_report: Mapped[MedicalReport | None] = relationship(foreign_keys=[linked_report_id])
    handled_by: Mapped[Profile | None] = relationship(foreign_keys=[handled_by_user_id])


class ReportAccessEvent(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """Append-oriented telemetry for real medical report views and downloads."""

    __tablename__ = "report_access_events"
    __table_args__ = (
        Index(
            "ix_report_access_events_report_created",
            "report_id",
            "created_at",
        ),
        Index(
            "ix_report_access_events_inst_type_created",
            "institution_id",
            "event_type",
            "created_at",
        ),
    )

    report_id: Mapped[UUID] = mapped_column(
        ForeignKey("medical_reports.id", ondelete="RESTRICT"),
        nullable=False,
    )
    actor_user_id: Mapped[UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="RESTRICT"),
        nullable=False,
    )
    actor_role: Mapped[str] = mapped_column(String(40), nullable=False)
    institution_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("institutions.id", ondelete="RESTRICT"),
        nullable=True,
    )
    event_type: Mapped[ReportAccessEventType] = mapped_column(
        Enum(ReportAccessEventType, native_enum=False, length=20, create_constraint=True),
        nullable=False,
    )
    correlation_id: Mapped[str] = mapped_column(String(64), nullable=False)

    report: Mapped[MedicalReport] = relationship(foreign_keys=[report_id])
    actor: Mapped[Profile] = relationship(foreign_keys=[actor_user_id])
    institution: Mapped[Institution | None] = relationship(foreign_keys=[institution_id])
