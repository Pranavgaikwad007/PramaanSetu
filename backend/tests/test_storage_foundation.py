"""Private storage foundation, naming convention, and security policy tests."""

from __future__ import annotations

import json
from uuid import uuid4

import httpx
import pytest

from app.core.config import Settings
from app.core.exceptions import ServiceUnavailableError, ValidationDomainError
from app.integrations.supabase.storage import (
    BucketSpec,
    SupabaseStorageClient,
    build_institution_verification_object_path,
    build_medical_report_object_path,
)
from app.services.storage_service import StorageFoundationService


def test_private_object_path_conventions_and_validation() -> None:
    inst_id = uuid4()
    rep_id = uuid4()
    obj_id = uuid4()

    report_path = build_medical_report_object_path(inst_id, rep_id, 2, obj_id)
    assert report_path == f"institutions/{inst_id}/reports/{rep_id}/v2/{obj_id}.enc"

    kyc_path = build_institution_verification_object_path(
        inst_id, "REGISTRATION_CERTIFICATE", obj_id, "pdf"
    )
    assert kyc_path == f"institutions/{inst_id}/verification/registration_certificate/{obj_id}.pdf"

    with pytest.raises(ValidationDomainError):
        build_medical_report_object_path(inst_id, rep_id, 0, obj_id)

    with pytest.raises(ValidationDomainError):
        build_institution_verification_object_path(inst_id, "../escape", obj_id, "pdf")


def test_storage_service_never_allows_public_buckets() -> None:
    settings = Settings(
        _env_file=None,
        supabase_url="https://example.supabase.co",
        supabase_secret_key="sb_secret_test",
    )
    client = SupabaseStorageClient(settings=settings)
    with pytest.raises(ValidationDomainError):
        client.ensure_private_bucket(
            BucketSpec(
                name="medical-reports",
                public=True,
                file_size_limit=1024,
                allowed_mime_types=("application/pdf",),
            )
        )


def test_storage_provision_uses_private_settings_via_mock_transport() -> None:
    created_payloads: list[dict[str, object]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        if request.method == "GET" and request.url.path.endswith("/bucket/medical-reports"):
            return (
                httpx.Response(
                    200,
                    json={
                        "name": "medical-reports",
                        "public": False,
                        "file_size_limit": 15728640,
                        "allowed_mime_types": ["application/octet-stream", "application/pdf"],
                    },
                )
                if any(p.get("name") == "medical-reports" for p in created_payloads)
                else httpx.Response(404, json={"message": "Bucket not found"})
            )
        verif_suffix = "/bucket/institution-verification"
        if request.method == "GET" and request.url.path.endswith(verif_suffix):
            return (
                httpx.Response(
                    200,
                    json={
                        "name": "institution-verification",
                        "public": False,
                        "file_size_limit": 10485760,
                        "allowed_mime_types": ["application/pdf"],
                    },
                )
                if any(p.get("name") == "institution-verification" for p in created_payloads)
                else httpx.Response(404, json={"message": "Bucket not found"})
            )
        if request.method == "POST" and request.url.path.endswith("/bucket"):
            created_payloads.append(json.loads(request.content.decode()))
            return httpx.Response(200, json={"name": created_payloads[-1]["name"]})
        return httpx.Response(400, json={"error": "unexpected"})

    mock_http = httpx.Client(transport=httpx.MockTransport(handler))
    settings = Settings(
        _env_file=None,
        supabase_url="https://example.supabase.co",
        supabase_secret_key="sb_secret_test",
    )
    service = StorageFoundationService(
        settings=settings,
        client=SupabaseStorageClient(settings=settings, http_client=mock_http),
    )
    results = service.ensure_required_private_buckets()

    assert len(results) == 2
    assert all(r.exists and r.public is False for r in results)
    assert all(payload["public"] is False for payload in created_payloads)


def test_storage_network_errors_do_not_leak_secret_keys() -> None:
    def failing_handler(_request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("Connection refused")

    mock_http = httpx.Client(transport=httpx.MockTransport(failing_handler))
    settings = Settings(
        _env_file=None,
        supabase_url="https://example.supabase.co",
        supabase_secret_key="sb_secret_MUST_NOT_LEAK",
    )
    client = SupabaseStorageClient(settings=settings, http_client=mock_http)
    with pytest.raises(ServiceUnavailableError) as exc_info:
        client.get_bucket("medical-reports")
    assert "sb_secret_MUST_NOT_LEAK" not in str(exc_info.value)
