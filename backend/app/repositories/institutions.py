"""Institution, membership, verification document, and patient association repositories."""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.institutions import (
    Institution,
    InstitutionDocument,
    InstitutionMembership,
    PatientAssociation,
)
from app.repositories.base import BaseRepository


class InstitutionRepository(BaseRepository[Institution]):
    def __init__(self, session: Session) -> None:
        super().__init__(session, Institution)

    def get_by_registration_number(self, registration_number: str) -> Institution | None:
        stmt = select(Institution).where(Institution.registration_number == registration_number)
        return self.session.execute(stmt).scalar_one_or_none()


class InstitutionMembershipRepository(BaseRepository[InstitutionMembership]):
    def __init__(self, session: Session) -> None:
        super().__init__(session, InstitutionMembership)

    def list_for_user(self, user_id: UUID) -> list[InstitutionMembership]:
        stmt = select(InstitutionMembership).where(InstitutionMembership.user_id == user_id)
        return list(self.session.execute(stmt).scalars().all())


class InstitutionDocumentRepository(BaseRepository[InstitutionDocument]):
    def __init__(self, session: Session) -> None:
        super().__init__(session, InstitutionDocument)

    def list_for_institution(self, institution_id: UUID) -> list[InstitutionDocument]:
        stmt = select(InstitutionDocument).where(
            InstitutionDocument.institution_id == institution_id
        )
        return list(self.session.execute(stmt).scalars().all())


class PatientAssociationRepository(BaseRepository[PatientAssociation]):
    def __init__(self, session: Session) -> None:
        super().__init__(session, PatientAssociation)
