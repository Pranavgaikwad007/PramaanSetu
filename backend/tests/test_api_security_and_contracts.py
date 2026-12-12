"""Security, fail-closed authorization, CORS, and error envelope contract tests."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings

PROTECTED_ROUTES = [
    ("GET", "/api/v1/auth/session"),
    ("GET", "/api/v1/users/me"),
    ("GET", "/api/v1/patients/me"),
    ("GET", "/api/v1/doctors/me"),
    ("GET", "/api/v1/institutions/me"),
    ("GET", "/api/v1/reports"),
    ("POST", "/api/v1/reports"),
    ("GET", "/api/v1/access-requests"),
    ("GET", "/api/v1/shares"),
    ("GET", "/api/v1/notifications"),
    ("GET", "/api/v1/admin/institutions"),
    ("GET", "/api/v1/blockchain/transactions"),
    ("GET", "/api/v1/audit/events"),
]


@pytest.mark.parametrize(("method", "path"), PROTECTED_ROUTES)
def test_protected_endpoints_fail_closed_without_auth(
    api_client: TestClient,
    method: str,
    path: str,
) -> None:
    response = api_client.request(
        method,
        path,
        headers={"Authorization": "Bearer forged.phase2.token"},
    )
    assert response.status_code == 401
    assert response.headers.get("WWW-Authenticate") == "Bearer"
    payload = response.json()
    assert payload["error"]["code"] == "AUTHENTICATION_REQUIRED"
    assert "correlation_id" in payload["error"]


def test_public_verification_and_share_links_do_not_fake_results(
    api_client: TestClient,
) -> None:
    verify_resp = api_client.get("/api/v1/verify/PS-DEMO-2026-001")
    assert verify_resp.status_code == 501
    assert verify_resp.json()["error"]["code"] == "VERIFICATION_ENGINE_PENDING"

    share_resp = api_client.get("/api/v1/shares/token/some-random-token")
    assert share_resp.status_code == 501
    assert share_resp.json()["error"]["code"] == "SHARING_LINKS_NOT_ENABLED"


def test_cors_allows_configured_origins_and_rejects_wildcard() -> None:
    with pytest.raises(ValueError, match="Wildcard"):
        Settings(_env_file=None, cors_origins=["*"])


def test_cors_preflight_allows_vercel_and_localhost(api_client: TestClient) -> None:
    for origin in ("http://localhost:5173", "https://pramaansetu-frontend.vercel.app"):
        res = api_client.options(
            "/api/v1/health",
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": "GET",
            },
        )
        assert res.status_code == 200
        assert res.headers.get("access-control-allow-origin") == origin

    disallowed = api_client.options(
        "/api/v1/health",
        headers={
            "Origin": "https://untrusted-site.invalid",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert disallowed.headers.get("access-control-allow-origin") is None
