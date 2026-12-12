"""Backend smoke tests."""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_v1_health_check() -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["service"] == "PramaanSetu API"
    assert payload["version"] == "0.1.0"
    assert "timestamp" in payload


def test_root_health_check() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
