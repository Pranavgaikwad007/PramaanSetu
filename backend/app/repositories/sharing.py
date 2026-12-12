"""Access request and sharing grant repositories."""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.sharing import AccessRequest, SharingGrant
from app.repositories.base import BaseRepository


class AccessRequestRepository(BaseRepository[AccessRequest]):
    def __init__(self, session: Session) -> None:
        super().__init__(session, AccessRequest)

    def list_for_patient(self, patient_user_id: UUID) -> list[AccessRequest]:
        stmt = select(AccessRequest).where(AccessRequest.patient_user_id == patient_user_id)
        return list(self.session.execute(stmt).scalars().all())


class SharingGrantRepository(BaseRepository[SharingGrant]):
    def __init__(self, session: Session) -> None:
        super().__init__(session, SharingGrant)

    def get_by_token_digest(self, token_digest: str) -> SharingGrant | None:
        stmt = select(SharingGrant).where(SharingGrant.share_token_digest == token_digest)
        return self.session.execute(stmt).scalar_one_or_none()
