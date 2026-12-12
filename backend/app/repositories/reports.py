"""Medical report and immutable version repositories."""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.reports import MedicalReport, ReportVersion
from app.repositories.base import BaseRepository


class MedicalReportRepository(BaseRepository[MedicalReport]):
    def __init__(self, session: Session) -> None:
        super().__init__(session, MedicalReport)

    def get_by_verification_id(self, verification_id: str) -> MedicalReport | None:
        stmt = select(MedicalReport).where(
            MedicalReport.verification_id == verification_id.strip().upper()
        )
        return self.session.execute(stmt).scalar_one_or_none()


class ReportVersionRepository(BaseRepository[ReportVersion]):
    def __init__(self, session: Session) -> None:
        super().__init__(session, ReportVersion)

    def list_for_report(self, report_id: UUID) -> list[ReportVersion]:
        stmt = (
            select(ReportVersion)
            .where(ReportVersion.report_id == report_id)
            .order_by(ReportVersion.version_number.asc())
        )
        return list(self.session.execute(stmt).scalars().all())
