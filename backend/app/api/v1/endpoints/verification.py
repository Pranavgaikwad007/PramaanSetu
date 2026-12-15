"""Public report integrity & issuer verification engine (zero PII exposed)."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, File, Request, UploadFile
from sqlalchemy import func, select
from sqlalchemy.orm import joinedload

from app.api.dependencies import DbSession
from app.core.crypto import compute_sha256_hex
from app.core.exceptions import ValidationDomainError
from app.core.logging import correlation_id_ctx
from app.core.rls import apply_pg_rls_context
from app.core.security import hash_client_ip
from app.models.blockchain import BlockchainTransaction
from app.models.enums import (
    BlockchainTxStatus,
    InstitutionApprovalStatus,
    ReportLifecycleStatus,
    VerificationMethod,
    VersionStatus,
)
from app.models.monitoring import VerificationEvent
from app.models.reports import MedicalReport, ReportVersion
from app.schemas.common import ErrorEnvelope
from app.schemas.sprint2 import PublicVerificationDetailOut, VerificationHashCheckRequest

router = APIRouter(prefix="/verify", tags=["verification"])

MAX_VERIFY_FILE_BYTES = 10 * 1024 * 1024


def _evaluate_and_log_verification(
    db: DbSession,
    *,
    verification_id: str,
    method: VerificationMethod,
    checked_sha256: str | None,
    client_ip: str | None,
    verifier_actor_id: UUID | None = None,
) -> PublicVerificationDetailOut:
    """Evaluate authenticity & integrity without returning confidential patient PII."""
    normalized_id = verification_id.strip().upper()
    if len(normalized_id) < 4:
        raise ValidationDomainError(
            code="INVALID_VERIFICATION_ID",
            message="Please enter a valid report verification ID.",
        )

    apply_pg_rls_context(db, auth_stage="public_verify")

    report = db.scalar(
        select(MedicalReport)
        .options(
            joinedload(MedicalReport.institution),
            joinedload(MedicalReport.versions),
        )
        .where(func.upper(MedicalReport.verification_id) == normalized_id)
    )
    now = datetime.now(UTC)

    if report is None:
        db.add(
            VerificationEvent(
                report_id=None,
                report_version_id=None,
                verification_id_input=normalized_id,
                verification_method=method,
                verdict="REPORT_NOT_FOUND",
                file_hash_checked=checked_sha256,
                file_integrity_checked=checked_sha256 is not None,
                issuer_trusted=None,
                verifier_actor_id=verifier_actor_id,
                ip_address_hash=hash_client_ip(client_ip),
                correlation_id=correlation_id_ctx.get(),
                verified_at=now,
            )
        )
        db.flush()
        return PublicVerificationDetailOut(
            verification_id=normalized_id,
            verification_method=method,
            verdict="REPORT_NOT_FOUND",
            file_integrity_checked=checked_sha256 is not None,
            document_hash_checked=checked_sha256,
            expected_document_hash=None,
            issuer_trusted=None,
            issuer_name=None,
            report_category=None,
            report_version=None,
            issued_at=None,
            blockchain_network=None,
            transaction_reference=None,
            blockchain_status="PENDING",
            checked_at=now,
            message="No registered medical report matches that verification ID.",
        )

    versions = sorted(report.versions, key=lambda v: v.version_number)
    current_version: ReportVersion | None = next(
        (v for v in versions if v.id == report.current_version_id),
        versions[-1] if versions else None,
    )
    issuer_trusted = (
        report.institution is not None
        and report.institution.approval_status == InstitutionApprovalStatus.APPROVED
    )
    issuer_name = report.institution.name if report.institution else None

    confirmed_tx: BlockchainTransaction | None = None
    if current_version is not None:
        confirmed_tx = db.scalar(
            select(BlockchainTransaction)
            .where(
                BlockchainTransaction.related_report_version_id == current_version.id,
                BlockchainTransaction.status == BlockchainTxStatus.CONFIRMED,
            )
            .order_by(BlockchainTransaction.created_at.desc())
        )

    expected_hash = current_version.document_sha256 if current_version else None

    if report.lifecycle_status == ReportLifecycleStatus.REVOKED:
        verdict = "REPORT_REVOKED"
        message = (
            "This medical report has been revoked by the issuing healthcare institution."
        )
    elif not issuer_trusted:
        verdict = "ISSUER_NOT_TRUSTED"
        message = (
            "Issuing institution is not currently approved for trusted medical verification."
        )
    elif checked_sha256 is not None:
        normalized_hash = checked_sha256.strip().lower()
        if expected_hash and normalized_hash == expected_hash.lower():
            verdict = "DOCUMENT_INTEGRITY_VERIFIED"
            message = (
                "File SHA-256 fingerprint matches the registered medical report record issued "
                f"by {issuer_name}."
            )
        elif any(
            v.document_sha256.lower() == normalized_hash
            and v.version_status == VersionStatus.SUPERSEDED
            for v in versions
        ):
            verdict = "REPORT_SUPERSEDED"
            message = (
                "This file matches an earlier version of the report that was superseded by a "
                "newer corrected version."
            )
        else:
            verdict = "DOCUMENT_HASH_MISMATCH"
            message = (
                "File fingerprint does NOT match the issued medical report. The file may have "
                "been modified, corrupted, or paired with the wrong verification ID."
            )
    else:
        if report.lifecycle_status == ReportLifecycleStatus.SUPERSEDED:
            verdict = "REPORT_SUPERSEDED"
            message = "This report has been superseded by a newer record."
        else:
            verdict = "REGISTERED_RECORD_FOUND"
            message = (
                "Valid registered report found. Upload the original PDF/image to verify "
                "cryptographic document integrity."
            )

    db.add(
        VerificationEvent(
            report_id=report.id,
            report_version_id=current_version.id if current_version else None,
            verification_id_input=normalized_id,
            verification_method=method,
            verdict=verdict,
            file_hash_checked=checked_sha256.lower() if checked_sha256 else None,
            file_integrity_checked=checked_sha256 is not None,
            issuer_trusted=issuer_trusted,
            verifier_actor_id=verifier_actor_id,
            ip_address_hash=hash_client_ip(client_ip),
            correlation_id=correlation_id_ctx.get(),
            verified_at=now,
        )
    )
    db.flush()

    return PublicVerificationDetailOut(
        verification_id=report.verification_id,
        verification_method=method,
        verdict=verdict,
        file_integrity_checked=checked_sha256 is not None,
        document_hash_checked=checked_sha256.lower() if checked_sha256 else None,
        expected_document_hash=expected_hash,
        issuer_trusted=issuer_trusted,
        issuer_name=issuer_name,
        report_category=report.report_category,
        report_version=current_version.version_number if current_version else None,
        issued_at=report.created_at,
        blockchain_network=confirmed_tx.blockchain_network if confirmed_tx else None,
        transaction_reference=confirmed_tx.tx_hash if confirmed_tx else None,
        blockchain_status="CONFIRMED" if confirmed_tx else "PENDING",
        checked_at=now,
        message=message,
    )


@router.get(
    "/{verification_id}",
    response_model=PublicVerificationDetailOut,
    responses={422: {"model": ErrorEnvelope}},
    summary="Lookup public medical report authenticity & metadata without patient PII",
)
def verify_by_id(
    verification_id: str,
    db: DbSession,
    request: Request,
    method: VerificationMethod = VerificationMethod.ID_LOOKUP,
) -> PublicVerificationDetailOut:
    return _evaluate_and_log_verification(
        db,
        verification_id=verification_id,
        method=method,
        checked_sha256=None,
        client_ip=request.client.host if request.client else None,
    )


@router.post(
    "/{verification_id}/file",
    response_model=PublicVerificationDetailOut,
    responses={422: {"model": ErrorEnvelope}},
    summary="Compare uploaded file SHA-256 fingerprint against registered medical report",
)
async def verify_uploaded_file(
    verification_id: str,
    db: DbSession,
    request: Request,
    file: Annotated[UploadFile, File(...)],
    method: VerificationMethod = VerificationMethod.FILE_UPLOAD,
) -> PublicVerificationDetailOut:
    content = await file.read()
    if not content:
        raise ValidationDomainError(
            code="EMPTY_VERIFICATION_FILE",
            message="Please select a non-empty file to verify.",
        )
    if len(content) > MAX_VERIFY_FILE_BYTES:
        raise ValidationDomainError(
            code="FILE_TOO_LARGE",
            message="Verification file must not exceed 10 MiB.",
        )
    file_sha256 = compute_sha256_hex(content)
    return _evaluate_and_log_verification(
        db,
        verification_id=verification_id,
        method=method,
        checked_sha256=file_sha256,
        client_ip=request.client.host if request.client else None,
    )


@router.post(
    "/{verification_id}/hash",
    response_model=PublicVerificationDetailOut,
    responses={422: {"model": ErrorEnvelope}},
    summary="Compare client-computed SHA-256 hex digest against registered medical report",
)
def verify_hash_digest(
    verification_id: str,
    payload: VerificationHashCheckRequest,
    db: DbSession,
    request: Request,
) -> PublicVerificationDetailOut:
    digest = payload.file_sha256.strip().lower()
    if len(digest) != 64 or any(c not in "0123456789abcdef" for c in digest):
        raise ValidationDomainError(
            code="INVALID_SHA256_DIGEST",
            message="SHA-256 fingerprint must be a 64-character hexadecimal string.",
        )
    return _evaluate_and_log_verification(
        db,
        verification_id=verification_id,
        method=payload.verification_method,
        checked_sha256=digest,
        client_ip=request.client.host if request.client else None,
    )
