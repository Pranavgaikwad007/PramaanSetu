"""Sprint 1 integration tests covering ES256 JWKS verification, RBAC, and report requests."""

from __future__ import annotations

import json
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID, uuid4

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from jwt.algorithms import ECAlgorithm
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings
from app.core.security import clear_jwks_cache
from app.integrations.supabase.auth import SupabaseAdminUser, SupabaseAuthSession
from app.models.enums import (
    AccountStatus,
    InstitutionType,
    RoleGrantStatus,
    UserRoleType,
)
from app.models.identity import Profile, UserRole


def _generate_ec_keypair() -> tuple[ec.EllipticCurvePrivateKey, dict[str, Any]]:
    private_key = ec.generate_private_key(ec.SECP256R1())
    public_jwk = json.loads(ECAlgorithm.to_jwk(private_key.public_key()))
    public_jwk["kid"] = "test-es256-kid-1"
    public_jwk["alg"] = "ES256"
    public_jwk["use"] = "sig"
    return private_key, {"keys": [public_jwk]}


def _mint_es256_jwt(
    private_key: ec.EllipticCurvePrivateKey,
    *,
    sub: UUID,
    email: str,
    expires_delta: timedelta = timedelta(hours=1),
    aud: str = "authenticated",
) -> str:
    now = datetime.now(UTC)
    payload = {
        "sub": str(sub),
        "email": email,
        "aud": aud,
        "iat": int(now.timestamp()),
        "exp": int((now + expires_delta).timestamp()),
    }
    return jwt.encode(
        payload,
        private_key,
        algorithm="ES256",
        headers={"kid": "test-es256-kid-1"},
    )


def test_es256_jwks_rbac_and_sprint1_workflows(
    api_client: TestClient,
    isolated_settings: Settings,
    db_engine,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    clear_jwks_cache()
    priv_key, jwks_dict = _generate_ec_keypair()

    # Patch JWKS fetch cleanly using test EC keypair
    monkeypatch.setattr(
        "app.core.security._get_jwks_set",
        lambda settings, force_refresh=False: jwt.PyJWKSet.from_dict(jwks_dict),
    )

    auth_store: dict[str, UUID] = {}
    deleted_auth_users: list[UUID] = []

    def fake_admin_create(
        settings: Settings,
        *,
        email: str,
        password: str,
        full_name: str,
        email_confirm: bool = True,
        app_metadata: dict[str, Any] | None = None,
    ) -> SupabaseAdminUser:
        uid = uuid4()
        auth_store[email.lower()] = uid
        return SupabaseAdminUser(id=uid, email=email.lower(), email_confirmed=True)

    def fake_admin_delete(settings: Settings, user_id: UUID) -> None:
        deleted_auth_users.append(user_id)

    def fake_sign_in(
        settings: Settings,
        *,
        email: str,
        password: str,
    ) -> SupabaseAuthSession:
        uid = auth_store[email.lower()]
        token = _mint_es256_jwt(priv_key, sub=uid, email=email.lower())
        return SupabaseAuthSession(
            access_token=token,
            refresh_token="refresh-tok-123",
            expires_in=3600,
            token_type="bearer",
            user_id=uid,
            email=email.lower(),
            email_confirmed=True,
        )

    monkeypatch.setattr("app.services.auth_service.admin_create_auth_user", fake_admin_create)
    monkeypatch.setattr("app.services.auth_service.admin_delete_auth_user", fake_admin_delete)
    monkeypatch.setattr("app.services.auth_service.sign_in_with_password", fake_sign_in)

    # Provision private SUPER_ADMIN directly in DB + test auth store
    admin_id = uuid4()
    auth_store["admin@pramaansetu.com"] = admin_id
    factory = sessionmaker(bind=db_engine, autocommit=False, autoflush=False, class_=Session)
    with factory() as s:
        s.add(
            Profile(
                id=admin_id,
                email="admin@pramaansetu.com",
                full_name="Platform Admin",
                account_status=AccountStatus.ACTIVE,
                email_verified_at=datetime.now(UTC),
            )
        )
        s.add(
            UserRole(
                user_id=admin_id,
                role=UserRoleType.SUPER_ADMIN,
                is_primary=True,
                status=RoleGrantStatus.ACTIVE,
            )
        )
        s.commit()

    # 1. Admin login & zero initial counts
    admin_login = api_client.post(
        "/api/v1/auth/login",
        json={
            "email": "admin@pramaansetu.com",
            "password": "OwnerSecretPassword1!",
            "expected_portal": "admin",
        },
    )
    assert admin_login.status_code == 200
    admin_token = admin_login.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    stats_res = api_client.get("/api/v1/admin/stats", headers=admin_headers)
    assert stats_res.status_code == 200
    stats = stats_res.json()
    assert stats["total_patients"] == 0
    assert stats["total_doctors"] == 0
    assert stats["total_institutions"] == 0
    assert stats["pending_report_requests"] == 0

    # 2. Register Patient
    pat_reg = api_client.post(
        "/api/v1/auth/register/patient",
        json={
            "full_name": "Aarav Patient",
            "email": "aarav.pat@example.invalid",
            "phone": "+91 9876543210",
            "password": "StrongPassword1!",
        },
    )
    assert pat_reg.status_code == 201
    pat_token = pat_reg.json()["access_token"]
    pat_headers = {"Authorization": f"Bearer {pat_token}"}
    assert pat_reg.json()["user"]["primary_role"] == "PATIENT"

    # Patient cannot log into admin portal or read admin stats
    denied_admin_login = api_client.post(
        "/api/v1/auth/login",
        json={
            "email": "aarav.pat@example.invalid",
            "password": "StrongPassword1!",
            "expected_portal": "admin",
        },
    )
    assert denied_admin_login.status_code == 403
    assert api_client.get("/api/v1/admin/stats", headers=pat_headers).status_code == 403

    # 3. Register Doctor (starts PENDING_VERIFICATION)
    doc_reg = api_client.post(
        "/api/v1/auth/register/doctor",
        json={
            "full_name": "Dr. Meera Clinic",
            "email": "meera.doc@example.invalid",
            "phone": "+91 9811112222",
            "medical_registration_number": "MMC-2026-8812",
            "registering_council": "Maharashtra Medical Council",
            "specialization": "Pathology",
            "password": "StrongPassword1!",
        },
    )
    assert doc_reg.status_code == 201
    doc_token = doc_reg.json()["access_token"]
    doc_headers = {"Authorization": f"Bearer {doc_token}"}
    assert doc_reg.json()["user"]["doctor_profile"]["verification_status"] == "PENDING_VERIFICATION"
    assert api_client.get("/api/v1/doctors/me/authorized-reports", headers=doc_headers).json() == []

    # 4. Register two Institutions (Hospital A & Hospital B)
    inst_a_reg = api_client.post(
        "/api/v1/auth/register/institution",
        json={
            "institution_name": "Apollo Diagnostics Demo",
            "institution_type": InstitutionType.DIAGNOSTIC_LAB.value,
            "official_email": "lab@apollo.invalid",
            "contact_number": "+91 20 55551111",
            "registration_number": "LAB-DEMO-001",
            "address_summary": "100 Health Avenue, Pune",
            "representative_name": "Rohan Rep A",
            "representative_designation": "Director",
            "representative_email": "rep.a@apollo.invalid",
            "representative_phone": "+91 9822223333",
            "password": "StrongPassword1!",
        },
    )
    assert inst_a_reg.status_code == 201
    inst_a_id = inst_a_reg.json()["user"]["institution"]["id"]
    inst_a_headers = {"Authorization": f"Bearer {inst_a_reg.json()['access_token']}"}

    inst_b_reg = api_client.post(
        "/api/v1/auth/register/institution",
        json={
            "institution_name": "City Care Hospital Demo",
            "institution_type": InstitutionType.HOSPITAL.value,
            "official_email": "care@city.invalid",
            "contact_number": "+91 20 55552222",
            "registration_number": "HOSP-DEMO-002",
            "address_summary": "200 Care Lane, Mumbai",
            "representative_name": "Priya Rep B",
            "representative_designation": "Superintendent",
            "representative_email": "rep.b@city.invalid",
            "representative_phone": "+91 9833334444",
            "password": "StrongPassword1!",
        },
    )
    assert inst_b_reg.status_code == 201
    inst_b_headers = {"Authorization": f"Bearer {inst_b_reg.json()['access_token']}"}

    # Before approval: zero approved institutions for patients
    assert api_client.get("/api/v1/institutions/approved", headers=pat_headers).json() == []

    # Patient cannot request report from unapproved institution A
    unapproved_req = api_client.post(
        "/api/v1/patients/me/report-requests",
        headers=pat_headers,
        json={
            "institution_id": inst_a_id,
            "report_type": "Complete Blood Count",
            "test_date": "2026-12-14",
        },
    )
    assert unapproved_req.status_code == 422

    # 5. Admin approves Hospital A & Doctor
    assert (
        api_client.post(
            f"/api/v1/admin/institutions/{inst_a_id}/approve", headers=admin_headers
        ).status_code
        == 200
    )
    doc_profile_id = doc_reg.json()["user"]["doctor_profile"]["id"]
    assert (
        api_client.post(
            f"/api/v1/admin/doctors/{doc_profile_id}/approve", headers=admin_headers
        ).status_code
        == 200
    )

    approved_list = api_client.get("/api/v1/institutions/approved", headers=pat_headers).json()
    assert len(approved_list) == 1
    assert approved_list[0]["id"] == inst_a_id

    # 6. Patient submits report request to approved Hospital A
    req_res = api_client.post(
        "/api/v1/patients/me/report-requests",
        headers=pat_headers,
        json={
            "institution_id": inst_a_id,
            "report_type": "Lipid Profile",
            "test_date": "2026-12-14",
            "reference_number": "REC-8899",
            "patient_message": "Morning fasting sample",
        },
    )
    assert req_res.status_code == 201
    request_id = req_res.json()["id"]

    # Hospital A receives request; Hospital B does NOT
    a_requests = api_client.get(
        "/api/v1/institutions/me/report-requests", headers=inst_a_headers
    ).json()
    b_requests = api_client.get(
        "/api/v1/institutions/me/report-requests", headers=inst_b_headers
    ).json()
    assert len(a_requests) == 1
    assert a_requests[0]["id"] == request_id
    assert b_requests == []

    # Hospital B cannot update Hospital A's request
    assert (
        api_client.patch(
            f"/api/v1/institutions/me/report-requests/{request_id}",
            headers=inst_b_headers,
            json={"status": "PROCESSING"},
        ).status_code
        == 403  # Hospital B is still pending approval
    )

    # Hospital A cannot mark FULFILLED without a real linked report
    bad_fulfill = api_client.patch(
        f"/api/v1/institutions/me/report-requests/{request_id}",
        headers=inst_a_headers,
        json={"status": "FULFILLED"},
    )
    assert bad_fulfill.status_code == 422

    # Hospital A advances to PROCESSING
    proc_res = api_client.patch(
        f"/api/v1/institutions/me/report-requests/{request_id}",
        headers=inst_a_headers,
        json={"status": "PROCESSING", "status_note": "Sample under review"},
    )
    assert proc_res.status_code == 200
    assert proc_res.json()["status"] == "PROCESSING"

    # Admin live stats reflect real counts
    live_stats = api_client.get("/api/v1/admin/stats", headers=admin_headers).json()
    assert live_stats["total_patients"] == 1
    assert live_stats["total_doctors"] == 1
    assert live_stats["approved_doctors"] == 1
    assert live_stats["total_institutions"] == 2
    assert live_stats["approved_institutions"] == 1
    assert live_stats["pending_institutions"] == 1
    assert live_stats["processing_report_requests"] == 1
    assert live_stats["total_issued_reports"] == 0

    # Admin institution drilldown works
    drilldown = api_client.get(
        f"/api/v1/admin/institutions/{inst_a_id}/overview",
        headers=admin_headers,
    )
    assert drilldown.status_code == 200
    assert len(drilldown.json()["report_requests"]) == 1

    # Expired token fails closed
    expired_token = _mint_es256_jwt(
        priv_key,
        sub=admin_id,
        email="admin@pramaansetu.com",
        expires_delta=timedelta(minutes=-5),
    )
    assert (
        api_client.get(
            "/api/v1/admin/stats",
            headers={"Authorization": f"Bearer {expired_token}"},
        ).status_code
        == 401
    )

    # DB constraint forbids FULFILLED without linked_report_id
    with factory() as s:
        with pytest.raises(IntegrityError):
            s.execute(
                text("UPDATE report_requests SET status = 'FULFILLED' WHERE id = :id"),
                {"id": request_id.replace("-", "")},
            )
            s.commit()
        s.rollback()
