"""Health, readiness, correlation ID, and database failure handling tests."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.main import create_app


def test_root_health_check(api_client: TestClient) -> None:
    response = api_client.get("/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["service"] == "PramaanSetu API"
    assert "X-Correlation-ID" in response.headers


def test_v1_health_and_correlation_propagation(api_client: TestClient) -> None:
    response = api_client.get("/api/v1/health", headers={"X-Request-ID": "req_custom_12345"})
    assert response.status_code == 200
    assert response.headers["X-Correlation-ID"] == "req_custom_12345"
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["version"] == "0.2.0"
    assert "timestamp" in payload


def test_v1_readiness_success_with_isolated_database(api_client: TestClient) -> None:
    response = api_client.get("/api/v1/ready")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ready"
    assert payload["checks"]["database"]["status"] == "ok"
    assert payload["checks"]["database"]["latency_ms"] >= 0


def test_v1_readiness_fails_cleanly_when_database_unconfigured() -> None:
    unconfigured = Settings(_env_file=None, database_url=None)
    application = create_app()
    application.dependency_overrides[get_settings] = lambda: unconfigured

    with TestClient(application) as client:
        response = client.get("/api/v1/ready")

    assert response.status_code == 503
    payload = response.json()
    assert payload["status"] == "unavailable"
    assert payload["checks"]["database"]["status"] == "unavailable"
    assert payload["checks"]["database"]["detail"] == "Database connection is not configured."


def test_v1_readiness_masks_credentials_on_connection_failure() -> None:
    broken = Settings(
        _env_file=None,
        database_url="postgresql://user:supersecretpassword@127.0.0.1:1/nonexistent_db",
        database_connect_timeout=1,
    )
    application = create_app()
    application.dependency_overrides[get_settings] = lambda: broken

    with TestClient(application) as client:
        response = client.get("/api/v1/ready")

    assert response.status_code == 503
    body_text = response.text
    assert "supersecretpassword" not in body_text
    assert "127.0.0.1" not in body_text
    assert response.json()["checks"]["database"]["detail"] == "Database connectivity check failed."
