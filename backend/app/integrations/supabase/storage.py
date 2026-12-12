"""Private Supabase Storage integration client and strict object naming helpers."""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any
from uuid import UUID

import httpx

from app.core.config import Settings, get_settings
from app.core.exceptions import ServiceUnavailableError, ValidationDomainError

_SAFE_SEGMENT_RE = re.compile(r"^[a-zA-Z0-9_-]{1,80}$")
_SAFE_EXT_RE = re.compile(r"^[a-z0-9]{2,8}$")

DEFAULT_MEDICAL_REPORT_MIMES = (
    "application/octet-stream",
    "application/pdf",
    "image/png",
    "image/jpeg",
)
DEFAULT_VERIFICATION_DOC_MIMES = (
    "application/pdf",
    "image/png",
    "image/jpeg",
)


@dataclass(frozen=True)
class BucketSpec:
    """Private bucket security configuration."""

    name: str
    public: bool
    file_size_limit: int
    allowed_mime_types: tuple[str, ...]


@dataclass(frozen=True)
class BucketVerificationResult:
    """Verified bucket status returned by Supabase Storage API."""

    name: str
    exists: bool
    public: bool | None
    file_size_limit: int | None
    allowed_mime_types: list[str]


def _validate_segment(value: str, label: str) -> str:
    cleaned = value.strip()
    if not _SAFE_SEGMENT_RE.match(cleaned):
        raise ValidationDomainError(f"Invalid {label} segment for private storage key.")
    return cleaned


def build_medical_report_object_path(
    institution_id: UUID,
    report_id: UUID,
    version_number: int,
    object_id: UUID,
) -> str:
    """Build deterministic private ciphertext object path for an encrypted report version."""
    if version_number < 1:
        raise ValidationDomainError("Report version number must be >= 1.")
    return (
        f"institutions/{institution_id}/reports/{report_id}/"
        f"v{version_number}/{object_id}.enc"
    )


def build_institution_verification_object_path(
    institution_id: UUID,
    document_type: str,
    object_id: UUID,
    extension: str,
) -> str:
    """Build deterministic private storage object path for institution KYC artifacts."""
    doc_segment = _validate_segment(document_type.lower(), "document_type")
    ext = extension.strip().lstrip(".").lower()
    if not _SAFE_EXT_RE.match(ext):
        raise ValidationDomainError("Invalid file extension for verification document.")
    return f"institutions/{institution_id}/verification/{doc_segment}/{object_id}.{ext}"


class SupabaseStorageClient:
    """Server-side Storage REST client using privileged secret key (never exposes public URLs)."""

    def __init__(
        self,
        settings: Settings | None = None,
        http_client: httpx.Client | None = None,
    ) -> None:
        self.settings = settings or get_settings()
        self._external_client = http_client

    def _require_configured(self) -> tuple[str, str]:
        url = (self.settings.supabase_url or "").strip().rstrip("/")
        secret_key = (self.settings.effective_supabase_secret_key or "").strip()
        if not url or not secret_key:
            raise ServiceUnavailableError(
                message="Supabase Storage integration credentials are not configured.",
                code="STORAGE_NOT_CONFIGURED",
            )
        return url, secret_key

    def _headers(self, secret_key: str) -> dict[str, str]:
        return {
            "apikey": secret_key,
            "Authorization": f"Bearer {secret_key}",
            "Content-Type": "application/json",
        }

    def _request(
        self,
        method: str,
        path: str,
        json_body: dict[str, Any] | None = None,
    ) -> httpx.Response:
        base_url, secret_key = self._require_configured()
        target = f"{base_url}/storage/v1{path}"
        try:
            if self._external_client is not None:
                return self._external_client.request(
                    method,
                    target,
                    headers=self._headers(secret_key),
                    json=json_body,
                    timeout=15.0,
                )
            with httpx.Client(timeout=15.0) as client:
                return client.request(
                    method,
                    target,
                    headers=self._headers(secret_key),
                    json=json_body,
                )
        except httpx.HTTPError as exc:
            raise ServiceUnavailableError(
                message="Private storage service request failed.",
                code="STORAGE_UNAVAILABLE",
            ) from exc

    def get_bucket(self, bucket_name: str) -> BucketVerificationResult:
        """Inspect bucket metadata without leaking credentials."""
        response = self._request("GET", f"/bucket/{bucket_name}")
        if response.status_code == 404 or (
            response.status_code == 400 and "Bucket not found" in response.text
        ):
            return BucketVerificationResult(
                name=bucket_name,
                exists=False,
                public=None,
                file_size_limit=None,
                allowed_mime_types=[],
            )
        if response.status_code >= 400:
            raise ServiceUnavailableError(
                message="Unable to query private storage bucket metadata.",
                code="STORAGE_QUERY_FAILED",
            )
        data = response.json()
        return BucketVerificationResult(
            name=str(data.get("name", bucket_name)),
            exists=True,
            public=bool(data.get("public", True)),
            file_size_limit=data.get("file_size_limit"),
            allowed_mime_types=list(data.get("allowed_mime_types") or []),
        )

    def ensure_private_bucket(self, spec: BucketSpec) -> BucketVerificationResult:
        """Create or enforce private bucket settings (`public` is always forced False)."""
        if spec.public:
            raise ValidationDomainError("Medical and verification buckets must never be public.")

        existing = self.get_bucket(spec.name)
        payload = {
            "id": spec.name,
            "name": spec.name,
            "public": False,
            "file_size_limit": spec.file_size_limit,
            "allowed_mime_types": list(spec.allowed_mime_types),
        }

        if not existing.exists:
            resp = self._request("POST", "/bucket", json_body=payload)
            if resp.status_code >= 400:
                raise ServiceUnavailableError(
                    message=f"Failed to create private storage bucket '{spec.name}'.",
                    code="STORAGE_PROVISION_FAILED",
                )
        else:
            update_payload = {
                "public": False,
                "file_size_limit": spec.file_size_limit,
                "allowed_mime_types": list(spec.allowed_mime_types),
            }
            resp = self._request("PUT", f"/bucket/{spec.name}", json_body=update_payload)
            if resp.status_code >= 400:
                raise ServiceUnavailableError(
                    message=f"Failed to update private storage bucket '{spec.name}'.",
                    code="STORAGE_PROVISION_FAILED",
                )

        return self.get_bucket(spec.name)
