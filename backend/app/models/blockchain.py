"""Blockchain transaction audit and retry state foundation model."""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import (
    BigInteger,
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
from app.models.enums import BlockchainTxStatus, BlockchainTxType

if TYPE_CHECKING:
    from app.models.institutions import Institution
    from app.models.reports import ReportVersion


class BlockchainTransaction(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Tracks queued, submitted, confirmed, and failed smart-contract transactions."""

    __tablename__ = "blockchain_transactions"
    __table_args__ = (
        CheckConstraint("chain_id > 0", name="blockchain_tx_chain_id_pos"),
        CheckConstraint("attempt_count >= 0", name="blockchain_tx_attempt_non_neg"),
        CheckConstraint(
            "length(contract_address) = 42",
            name="blockchain_tx_contract_len_42",
        ),
        CheckConstraint(
            "tx_hash IS NULL OR length(tx_hash) = 66",
            name="blockchain_tx_hash_len_66",
        ),
        Index("ix_blockchain_tx_status_created", "status", "created_at"),
        Index(
            "ix_blockchain_tx_report_version_status",
            "related_report_version_id",
            "status",
        ),
    )

    tx_type: Mapped[BlockchainTxType] = mapped_column(
        Enum(BlockchainTxType, native_enum=False, length=32, create_constraint=True),
        nullable=False,
    )
    related_institution_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("institutions.id", ondelete="RESTRICT"),
        nullable=True,
    )
    related_report_version_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("report_versions.id", ondelete="RESTRICT"),
        nullable=True,
    )
    blockchain_network: Mapped[str] = mapped_column(String(80), nullable=False)
    chain_id: Mapped[int] = mapped_column(Integer, nullable=False)
    contract_address: Mapped[str] = mapped_column(String(42), nullable=False)
    tx_hash: Mapped[str | None] = mapped_column(String(66), unique=True, nullable=True)
    nonce: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    status: Mapped[BlockchainTxStatus] = mapped_column(
        Enum(BlockchainTxStatus, native_enum=False, length=24, create_constraint=True),
        nullable=False,
        default=BlockchainTxStatus.QUEUED,
    )
    block_number: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    gas_used: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    attempt_count: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default=text("0"),
    )
    failure_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    institution: Mapped[Institution | None] = relationship(
        back_populates="blockchain_transactions",
        foreign_keys=[related_institution_id],
    )
    report_version: Mapped[ReportVersion | None] = relationship(
        back_populates="blockchain_transactions",
        foreign_keys=[related_report_version_id],
    )
