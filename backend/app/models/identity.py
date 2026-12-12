"""Identity and role management ORM models."""

from __future__ import annotations

from datetime import date, datetime
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin, utc_now
from app.models.enums import (
    AccountStatus,
    DoctorVerificationStatus,
    RoleGrantStatus,
    UserRoleType,
)

if TYPE_CHECKING:
    from app.models.institutions import (
        Institution,
        InstitutionMembership,
        PatientAssociation,
    )
    from app.models.monitoring import AuditEvent, Notification
    from app.models.reports import MedicalReport
    from app.models.sharing import AccessRequest, SharingGrant


class Profile(TimestampMixin, Base):
    """Core user identity profile linked to Supabase Auth user UUIDs (never stores passwords)."""

    __tablename__ = "profiles"
    __table_args__ = (
        CheckConstraint("length(trim(email)) > 3", name="profiles_email_non_empty"),
        CheckConstraint("length(trim(full_name)) >= 2", name="profiles_full_name_min_len"),
        Index("ix_profiles_account_status_created_at", "account_status", "created_at"),
    )

    # Mirrors Supabase Auth auth.users.id UUID
    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(200), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(30), nullable=True)
    account_status: Mapped[AccountStatus] = mapped_column(
        Enum(AccountStatus, native_enum=False, length=32, create_constraint=True),
        nullable=False,
        default=AccountStatus.PENDING_VERIFICATION,
    )
    email_verified_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    mfa_enabled: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default=text("false"),
    )

    # Relationships
    roles: Mapped[list[UserRole]] = relationship(
        back_populates="user",
        foreign_keys="UserRole.user_id",
        cascade="save-update, merge",
    )
    patient_profile: Mapped[PatientProfile | None] = relationship(
        back_populates="user",
        foreign_keys="PatientProfile.user_id",
        uselist=False,
    )
    doctor_profile: Mapped[DoctorProfile | None] = relationship(
        back_populates="user",
        foreign_keys="DoctorProfile.user_id",
        uselist=False,
    )
    institution_memberships: Mapped[list[InstitutionMembership]] = relationship(
        back_populates="user",
        foreign_keys="InstitutionMembership.user_id",
    )
    patient_associations: Mapped[list[PatientAssociation]] = relationship(
        back_populates="patient",
        foreign_keys="PatientAssociation.patient_user_id",
    )
    patient_reports: Mapped[list[MedicalReport]] = relationship(
        back_populates="patient",
        foreign_keys="MedicalReport.patient_user_id",
    )
    issued_reports: Mapped[list[MedicalReport]] = relationship(
        back_populates="issued_by",
        foreign_keys="MedicalReport.issued_by_user_id",
    )
    doctor_access_requests: Mapped[list[AccessRequest]] = relationship(
        back_populates="requester_doctor",
        foreign_keys="AccessRequest.requester_doctor_id",
    )
    patient_access_requests: Mapped[list[AccessRequest]] = relationship(
        back_populates="patient",
        foreign_keys="AccessRequest.patient_user_id",
    )
    patient_sharing_grants: Mapped[list[SharingGrant]] = relationship(
        back_populates="patient",
        foreign_keys="SharingGrant.patient_user_id",
    )
    received_sharing_grants: Mapped[list[SharingGrant]] = relationship(
        back_populates="grantee",
        foreign_keys="SharingGrant.grantee_user_id",
    )
    notifications: Mapped[list[Notification]] = relationship(
        back_populates="recipient",
        foreign_keys="Notification.recipient_user_id",
    )
    audit_events: Mapped[list[AuditEvent]] = relationship(
        back_populates="actor",
        foreign_keys="AuditEvent.actor_user_id",
    )


class UserRole(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Server-authoritative role assignment per user."""

    __tablename__ = "user_roles"
    __table_args__ = (
        UniqueConstraint("user_id", "role", name="uq_user_roles_user_id_role"),
        Index("ix_user_roles_user_status", "user_id", "status"),
    )

    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="RESTRICT"),
        nullable=False,
    )
    role: Mapped[UserRoleType] = mapped_column(
        Enum(UserRoleType, native_enum=False, length=32, create_constraint=True),
        nullable=False,
    )
    is_primary: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default=text("false"),
    )
    status: Mapped[RoleGrantStatus] = mapped_column(
        Enum(RoleGrantStatus, native_enum=False, length=24, create_constraint=True),
        nullable=False,
        default=RoleGrantStatus.ACTIVE,
    )
    granted_by: Mapped[UUID | None] = mapped_column(
        ForeignKey("profiles.id", ondelete="SET NULL"),
        nullable=True,
    )
    granted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        server_default=func.now(),
    )
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    user: Mapped[Profile] = relationship(
        back_populates="roles",
        foreign_keys=[user_id],
    )


class PatientProfile(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Patient-specific metadata without storing raw medical documents."""

    __tablename__ = "patient_profiles"
    __table_args__ = (
        CheckConstraint(
            "length(trim(patient_reference_code)) >= 6",
            name="patient_profiles_reference_code_len",
        ),
    )

    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="RESTRICT"),
        unique=True,
        nullable=False,
    )
    patient_reference_code: Mapped[str] = mapped_column(
        String(40),
        unique=True,
        nullable=False,
    )
    date_of_birth: Mapped[date | None] = mapped_column(Date, nullable=True)
    blood_group: Mapped[str | None] = mapped_column(String(12), nullable=True)
    emergency_contact_name: Mapped[str | None] = mapped_column(String(200), nullable=True)

    user: Mapped[Profile] = relationship(
        back_populates="patient_profile",
        foreign_keys=[user_id],
    )


class DoctorProfile(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Clinician registration credentials and administrative verification state."""

    __tablename__ = "doctor_profiles"
    __table_args__ = (
        UniqueConstraint(
            "medical_registration_number",
            "registering_council",
            name="uq_doctor_profiles_reg_council",
        ),
        Index("ix_doctor_profiles_verification_status", "verification_status", "created_at"),
    )

    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="RESTRICT"),
        unique=True,
        nullable=False,
    )
    medical_registration_number: Mapped[str] = mapped_column(String(100), nullable=False)
    registering_council: Mapped[str] = mapped_column(String(180), nullable=False)
    specialization: Mapped[str] = mapped_column(String(140), nullable=False)
    affiliated_institution_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("institutions.id", ondelete="SET NULL"),
        nullable=True,
    )
    affiliated_institution_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    verification_status: Mapped[DoctorVerificationStatus] = mapped_column(
        Enum(DoctorVerificationStatus, native_enum=False, length=32, create_constraint=True),
        nullable=False,
        default=DoctorVerificationStatus.PENDING_VERIFICATION,
    )
    verified_by: Mapped[UUID | None] = mapped_column(
        ForeignKey("profiles.id", ondelete="SET NULL"),
        nullable=True,
    )
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    rejection_reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    user: Mapped[Profile] = relationship(
        back_populates="doctor_profile",
        foreign_keys=[user_id],
    )
    affiliated_institution: Mapped[Institution | None] = relationship(
        back_populates="affiliated_doctors",
        foreign_keys=[affiliated_institution_id],
    )
