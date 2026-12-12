"""Identity and profile repositories."""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.identity import DoctorProfile, PatientProfile, Profile, UserRole
from app.repositories.base import BaseRepository


class ProfileRepository(BaseRepository[Profile]):
    def __init__(self, session: Session) -> None:
        super().__init__(session, Profile)

    def get_by_email(self, email: str) -> Profile | None:
        stmt = select(Profile).where(Profile.email == email.strip().lower())
        return self.session.execute(stmt).scalar_one_or_none()


class UserRoleRepository(BaseRepository[UserRole]):
    def __init__(self, session: Session) -> None:
        super().__init__(session, UserRole)

    def list_for_user(self, user_id: UUID) -> list[UserRole]:
        stmt = select(UserRole).where(UserRole.user_id == user_id)
        return list(self.session.execute(stmt).scalars().all())


class PatientProfileRepository(BaseRepository[PatientProfile]):
    def __init__(self, session: Session) -> None:
        super().__init__(session, PatientProfile)

    def get_by_user_id(self, user_id: UUID) -> PatientProfile | None:
        stmt = select(PatientProfile).where(PatientProfile.user_id == user_id)
        return self.session.execute(stmt).scalar_one_or_none()


class DoctorProfileRepository(BaseRepository[DoctorProfile]):
    def __init__(self, session: Session) -> None:
        super().__init__(session, DoctorProfile)

    def get_by_user_id(self, user_id: UUID) -> DoctorProfile | None:
        stmt = select(DoctorProfile).where(DoctorProfile.user_id == user_id)
        return self.session.execute(stmt).scalar_one_or_none()
