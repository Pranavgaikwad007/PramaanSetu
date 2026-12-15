"""AES-256-GCM envelope encryption, key wrapping, and SHA-256 privacy commitments."""

from __future__ import annotations

import base64
import hashlib
import os
from dataclasses import dataclass

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from app.core.config import Settings
from app.core.exceptions import ServiceUnavailableError, ValidationDomainError


@dataclass(frozen=True)
class EncryptedDocumentBundle:
    encrypted_bytes: bytes
    document_sha256: str
    commitment_salt_hex: str
    onchain_commitment_hex: str
    wrapped_dek_b64: str
    encryption_iv_b64: str
    encryption_tag_b64: str
    key_version: int


def compute_sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def compute_commitment_hex(document_sha256: str, salt_hex: str) -> str:
    """Compute privacy-preserving commitment over SHA-256 + salt (zero PII)."""
    digest = hashlib.sha256(f"{document_sha256.lower()}:{salt_hex.lower()}".encode()).hexdigest()
    return f"0x{digest}"


def _resolve_kek(settings: Settings) -> bytes:
    raw = (settings.document_envelope_key_b64 or "").strip()
    if not raw:
        raise ServiceUnavailableError(
            code="ENCRYPTION_KEY_MISSING",
            message="Document envelope encryption key is not configured on the server.",
        )
    try:
        key = base64.b64decode(raw, validate=True)
    except Exception as exc:
        raise ServiceUnavailableError(
            code="INVALID_ENCRYPTION_KEY",
            message="Server document encryption key is malformed.",
        ) from exc
    if len(key) != 32:
        raise ServiceUnavailableError(
            code="INVALID_ENCRYPTION_KEY",
            message="Document encryption key must decode to 32 bytes (AES-256).",
        )
    return key


def encrypt_document_bytes(
    plaintext: bytes,
    settings: Settings,
    *,
    key_version: int = 1,
) -> EncryptedDocumentBundle:
    """Encrypt report bytes using a fresh per-version AES-256-GCM DEK wrapped by KEK."""
    if not plaintext:
        raise ValidationDomainError(
            code="EMPTY_DOCUMENT",
            message="Uploaded medical report file cannot be empty.",
        )

    kek = _resolve_kek(settings)
    dek = os.urandom(32)
    doc_iv = os.urandom(12)

    ct_and_tag = AESGCM(dek).encrypt(doc_iv, plaintext, None)
    ciphertext = ct_and_tag[:-16]
    tag = ct_and_tag[-16:]

    wrap_iv = os.urandom(12)
    wrapped_dek_blob = wrap_iv + AESGCM(kek).encrypt(wrap_iv, dek, None)

    doc_sha256 = compute_sha256_hex(plaintext)
    salt_hex = os.urandom(32).hex()
    commitment_hex = compute_commitment_hex(doc_sha256, salt_hex)

    return EncryptedDocumentBundle(
        encrypted_bytes=ciphertext,
        document_sha256=doc_sha256,
        commitment_salt_hex=salt_hex,
        onchain_commitment_hex=commitment_hex,
        wrapped_dek_b64=base64.b64encode(wrapped_dek_blob).decode("ascii"),
        encryption_iv_b64=base64.b64encode(doc_iv).decode("ascii"),
        encryption_tag_b64=base64.b64encode(tag).decode("ascii"),
        key_version=key_version,
    )


def decrypt_document_bytes(
    encrypted_bytes: bytes,
    *,
    wrapped_dek_b64: str,
    encryption_iv_b64: str,
    encryption_tag_b64: str,
    expected_sha256: str,
    settings: Settings,
) -> bytes:
    """Unwrap DEK, decrypt AES-256-GCM ciphertext, and verify SHA-256 integrity."""
    kek = _resolve_kek(settings)
    try:
        wrapped_blob = base64.b64decode(wrapped_dek_b64, validate=True)
        wrap_iv, wrapped_dek_ct = wrapped_blob[:12], wrapped_blob[12:]
        dek = AESGCM(kek).decrypt(wrap_iv, wrapped_dek_ct, None)

        doc_iv = base64.b64decode(encryption_iv_b64, validate=True)
        tag = base64.b64decode(encryption_tag_b64, validate=True)
        plaintext = AESGCM(dek).decrypt(doc_iv, encrypted_bytes + tag, None)
    except Exception as exc:
        raise ServiceUnavailableError(
            code="DOCUMENT_DECRYPTION_FAILED",
            message="Encrypted medical report integrity check or decryption failed.",
        ) from exc

    if compute_sha256_hex(plaintext) != expected_sha256.lower():
        raise ServiceUnavailableError(
            code="DOCUMENT_INTEGRITY_MISMATCH",
            message="Decrypted medical report failed stored SHA-256 verification.",
        )
    return plaintext
