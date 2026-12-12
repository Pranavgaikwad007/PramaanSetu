"""Storage governance and private bucket specification service."""

from __future__ import annotations

from app.core.config import Settings, get_settings
from app.integrations.supabase.storage import (
    DEFAULT_MEDICAL_REPORT_MIMES,
    DEFAULT_VERIFICATION_DOC_MIMES,
    BucketSpec,
    BucketVerificationResult,
    SupabaseStorageClient,
)

MEDICAL_REPORTS_MAX_BYTES = 15 * 1024 * 1024  # 15 MiB for AES-256-GCM encrypted <=10 MiB payload
INSTITUTION_VERIFICATION_MAX_BYTES = 10 * 1024 * 1024  # 10 MiB


class StorageFoundationService:
    """Provides configured private bucket specifications and verification helpers."""

    def __init__(
        self,
        settings: Settings | None = None,
        client: SupabaseStorageClient | None = None,
    ) -> None:
        self.settings = settings or get_settings()
        self.client = client or SupabaseStorageClient(self.settings)

    def required_bucket_specs(self) -> list[BucketSpec]:
        """Return Phase 2 private storage bucket policies."""
        return [
            BucketSpec(
                name=self.settings.supabase_reports_bucket,
                public=False,
                file_size_limit=MEDICAL_REPORTS_MAX_BYTES,
                allowed_mime_types=DEFAULT_MEDICAL_REPORT_MIMES,
            ),
            BucketSpec(
                name=self.settings.supabase_verification_bucket,
                public=False,
                file_size_limit=INSTITUTION_VERIFICATION_MAX_BYTES,
                allowed_mime_types=DEFAULT_VERIFICATION_DOC_MIMES,
            ),
        ]

    def ensure_required_private_buckets(self) -> list[BucketVerificationResult]:
        """Provision or enforce privacy policies for required Supabase buckets."""
        return [
            self.client.ensure_private_bucket(spec)
            for spec in self.required_bucket_specs()
        ]

    def verify_required_buckets(self) -> list[BucketVerificationResult]:
        """Inspect required buckets and verify private configuration."""
        return [
            self.client.get_bucket(spec.name)
            for spec in self.required_bucket_specs()
        ]
