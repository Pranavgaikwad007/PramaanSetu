"""Healthcare institution onboarding, membership, document, and association models."""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin
from app.models.enums import (
    DocumentReviewStatus,
    InstitutionApprovalStatus,
    InstitutionDocumentType,
    InstitutionType,
    MembershipRole,
    MembershipStatus,
    PatientAssociationStatus,
)

if TYPE_CHECKING:
    from app.models.blockchain import BlockchainTransaction
    from app.models.identity import DoctorProfile, Profile
    from app.models.reports import MedicalReport
    from app.models.sharing import AccessRequest


class Institution(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Hospital or diagnostic laboratory undergoing governance verification."""

    __tablename__ = "institutions"
    __table_args__ = (
        CheckConstraint("length(trim(name)) >= 2", name="institutions_name_min_len"),
        CheckConstraint(
            "issuer_wallet_address IS NULL OR length(issuer_wallet_address) = 42",
            name="institutions_wallet_len_42",
        ),
        Index("ix_institutions_approval_status_created_at", "approval_status", "created_at"),
    )

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    institution_type: Mapped[InstitutionType] = mapped_column(
        Enum(InstitutionType, native_enum=False, length=32, create_constraint=True),
        nullable=False,
    )
    registration_number: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    official_email: Mapped[str] = mapped_column(String(255), nullable=False)
    official_domain: Mapped[str | None] = mapped_column(String(255), nullable=True)
    contact_number: Mapped[str | None] = mapped_column(String(30), nullable=True)
    address_summary: Mapped[str] = mapped_column(Text, nullable=False)
    issuer_wallet_address: Mapped[str | None] = mapped_column(
        String(42),
        unique=True,
        nullable=True,
    )
    approval_status: Mapped[InstitutionApprovalStatus] = mapped_column(
        Enum(InstitutionApprovalStatus, native_enum=False, length=32, create_constraint=True),
        nullable=False,
        default=InstitutionApprovalStatus.PENDING_REVIEW,
    )
    onchain_authorized: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default=text("false"),
    )
    created_by_user_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("profiles.id", ondelete="SET NULL"),
        nullable=True,
    )
    reviewed_by: Mapped[UUID | None] = mapped_column(
        ForeignKey("profiles.id", ondelete="SET NULL"),
        nullable=True,
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    rejection_or_suspension_reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    memberships: Mapped[list[InstitutionMembership]] = relationship(
        back_populates="institution",
        foreign_keys="InstitutionMembership.institution_id",
    )
    documents: Mapped[list[InstitutionDocument]] = relationship(
        back_populates="institution",
        foreign_keys="InstitutionDocument.institution_id",
    )
    patient_associations: Mapped[list[PatientAssociation]] = relationship(
        back_populates="institution",
        foreign_keys="PatientAssociation.institution_id",
    )
    reports: Mapped[list[MedicalReport]] = relationship(
        back_populates="institution",
        foreign_keys="MedicalReport.institution_id",
    )
    affiliated_doctors: Mapped[list[DoctorProfile]] = relationship(
        back_populates="affiliated_institution",
        foreign_keys="DoctorProfile.affiliated_institution_id",
    )
    blockchain_transactions: Mapped[list[BlockchainTransaction]] = relationship(
        back_populates="institution",
        foreign_keys="BlockchainTransaction.related_institution_id",
    )
    access_requests: Mapped[list[AccessRequest]] = relationship(
        back_populates="institution",
        foreign_keys="AccessRequest.institution_id",
    )


class InstitutionMembership(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Links authorized institutional administrators and staff to an institution."""

    __tablename__ = "institution_memberships"
    __table_args__ = (
        UniqueConstraint(
            "institution_id",
            "user_id",
            name="uq_institution_memberships_inst_user",
        ),
        Index("ix_institution_memberships_user_status", "user_id", "status"),
    )

    institution_id: Mapped[UUID] = mapped_column(
        ForeignKey("institutions.id", ondelete="RESTRICT"),
        nullable=False,
    )
    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="RESTRICT"),
        nullable=False,
    )
    membership_role: Mapped[MembershipRole] = mapped_column(
        Enum(MembershipRole, native_enum=False, length=24, create_constraint=True),
        nullable=False,
    )
    designation: Mapped[str | None] = mapped_column(String(120), nullable=True)
    status: Mapped[MembershipStatus] = mapped_column(
        Enum(MembershipStatus, native_enum=False, length=24, create_constraint=True),
        nullable=False,
        default=MembershipStatus.PENDING,
    )
    invited_by: Mapped[UUID | None] = mapped_column(
        ForeignKey("profiles.id", ondelete="SET NULL"),
        nullable=True,
    )

    institution: Mapped[Institution] = relationship(
        back_populates="memberships",
        foreign_keys=[institution_id],
    )
    user: Mapped[Profile] = relationship(
        back_populates="institution_memberships",
        foreign_keys=[user_id],
    )


class InstitutionDocument(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Metadata and private storage pointers for institution verification documents."""

    __tablename__ = "institution_documents"
    __table_args__ = (
        CheckConstraint("file_size_bytes > 0", name="institution_documents_file_size_pos"),
        CheckConstraint("length(sha256_digest) = 64", name="institution_documents_sha256_len"),
        Index("ix_institution_documents_inst_status", "institution_id", "review_status"),
    )

    institution_id: Mapped[UUID] = mapped_column(
        ForeignKey("institutions.id", ondelete="RESTRICT"),
        nullable=False,
    )
    uploaded_by_user_id: Mapped[UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="RESTRICT"),
        nullable=False,
    )
    document_type: Mapped[InstitutionDocumentType] = mapped_column(
        Enum(InstitutionDocumentType, native_enum=False, length=40, create_constraint=True),
        nullable=False,
    )
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    mime_type: Mapped[str] = mapped_column(String(120), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(BigInteger, nullable=False)
    sha256_digest: Mapped[str] = mapped_column(String(64), nullable=False)
    storage_bucket: Mapped[str] = mapped_column(String(120), nullable=False)
    storage_object_path: Mapped[str] = mapped_column(Text, unique=True, nullable=False)
    review_status: Mapped[DocumentReviewStatus] = mapped_column(
        Enum(DocumentReviewStatus, native_enum=False, length=24, create_constraint=True),
        nullable=False,
        default=DocumentReviewStatus.PENDING,
    )
    review_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    reviewed_by: Mapped[UUID | None] = mapped_column(
        ForeignKey("profiles.id", ondelete="SET NULL"),
        nullable=True,
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    institution: Mapped[Institution] = relationship(
        back_populates="documents",
        foreign_keys=[institution_id],
    )


class PatientAssociation(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Scoped relationship associating a patient with an issuing institution."""

    __tablename__ = "patient_associations"
    __table_args__ = (
        UniqueConstraint(
            "institution_id",
            "patient_user_id",
            name="uq_patient_associations_inst_patient",
        ),
        Index("ix_patient_associations_patient_status", "patient_user_id", "status"),
    )

    institution_id: Mapped[UUID] = mapped_column(
        ForeignKey("institutions.id", ondelete="RESTRICT"),
        nullable=False,
    )
    patient_user_id: Mapped[UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="RESTRICT"),
        nullable=False,
    )
    associated_by_user_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("profiles.id", ondelete="SET NULL"),
        nullable=True,
    )
    association_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    status: Mapped[PatientAssociationStatus] = mapped_column(
        Enum(PatientAssociationStatus, native_enum=False, length=24, create_constraint=True),
        nullable=False,
        default=PatientAssociationStatus.ACTIVE,
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    institution: Mapped[Institution] = relationship(
        back_populates="patient_associations",
        foreign_keys=[institution_id],
    )
    patient: Mapped[Profile] = relationship(
        back_populates="patient_associations",
        foreign_keys=[patient_user_id],
    )
