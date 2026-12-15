"""Sprint 2 integration tests: encrypted reports, verification, and doctor consent sharing."""

from __future__ import annotations

import hashlib
import json
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID, uuid4

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from jwt.algorithms import ECAlgorithm
from sqlalchemy.orm import sessionmaker

from app.core.config import Settings
from app.core.security import clear_jwks_cache
from app.integrations.supabase.auth import SupabaseAdminUser, SupabaseAuthSession
from app.models.enums import AccountStatus, RoleGrantStatus, UserRoleType
from app.models.identity import Profile, UserRole


def _generate_ec_keypair() -> tuple[ec.EllipticCurvePrivateKey, dict[str, Any]]:
    private_key = ec.generate_private_key(ec.SECP256R1())
    public_jwk = json.loads(ECAlgorithm.to_jwk(private_key.public_key()))
    public_jwk["kid"] = "sprint2-test-kid"
    public_jwk["alg"] = "ES256"
    public_jwk["use"] = "sig"
    return private_key, {"keys": [public_jwk]}


def _mint_es256_jwt(
    private_key: ec.EllipticCurvePrivateKey,
    *,
    sub: UUID,
    email: str,
) -> str:
    now = datetime.now(UTC)
    return jwt.encode(
        {
            "sub": str(sub),
            "email": email,
            "aud": "authenticated",
            "iat": int(now.timestamp()),
            "exp": int((now + timedelta(hours=1)).timestamp()),
        },
        private_key,
        algorithm="ES256",
        headers={"kid": "sprint2-test-kid"},
    )


def _auth_headers(
    private_key: ec.EllipticCurvePrivateKey, *, sub: UUID, email: str
) -> dict[str, str]:
    return {"Authorization": f"Bearer {_mint_es256_jwt(private_key, sub=sub, email=email)}"}


def test_sprint2_end_to_end_issuance_verification_and_sharing(
    api_client: TestClient,
    isolated_settings: Settings,
    db_engine,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    clear_jwks_cache()
    priv_key, jwks_dict = _generate_ec_keypair()
    monkeypatch.setattr(
        "app.core.security._get_jwks_set",
        lambda settings, force_refresh=False: jwt.PyJWKSet.from_dict(jwks_dict),
    )

    auth_store: dict[str, UUID] = {}

    def fake_admin_create(
        settings: Settings,
        *,
        email: str,
        password: str,
        full_name: str,
        email_confirm: bool = True,
        app_metadata: dict[str, Any] | None = None,
    ) -> SupabaseAdminUser:
        uid = auth_store.get(email.lower()) or uuid4()
        auth_store[email.lower()] = uid
        return SupabaseAdminUser(id=uid, email=email.lower(), email_confirmed=True)

    def fake_login(
        settings: Settings,
        *,
        email: str,
        password: str,
    ) -> SupabaseAuthSession:
        uid = auth_store[email.lower()]
        token = _mint_es256_jwt(priv_key, sub=uid, email=email.lower())
        return SupabaseAuthSession(
            access_token=token,
            refresh_token="refresh-sprint2",
            expires_in=3600,
            token_type="bearer",
            user_id=uid,
            email=email.lower(),
            email_confirmed=True,
        )

    monkeypatch.setattr("app.services.auth_service.admin_create_auth_user", fake_admin_create)
    monkeypatch.setattr("app.services.auth_service.sign_in_with_password", fake_login)
    monkeypatch.setattr("app.services.auth_service.admin_delete_auth_user", lambda *a, **kw: None)

    storage_objects: dict[tuple[str, str], bytes] = {}

    def fake_upload(
        self,
        bucket_name: str,
        object_path: str,
        data: bytes,
        *,
        content_type: str = "application/octet-stream",
    ) -> None:
        storage_objects[(bucket_name, object_path)] = data

    def fake_download(self, bucket_name: str, object_path: str) -> bytes:
        return storage_objects[(bucket_name, object_path)]

    def fake_delete(self, bucket_name: str, object_path: str) -> None:
        storage_objects.pop((bucket_name, object_path), None)

    monkeypatch.setattr(
        "app.api.v1.endpoints.reports.SupabaseStorageClient.upload_object", fake_upload
    )
    monkeypatch.setattr(
        "app.api.v1.endpoints.reports.SupabaseStorageClient.download_object", fake_download
    )
    monkeypatch.setattr(
        "app.api.v1.endpoints.reports.SupabaseStorageClient.delete_object", fake_delete
    )

    admin_id = uuid4()
    auth_store["admin@pramaansetu.com"] = admin_id
    with sessionmaker(bind=db_engine)() as sess:
        sess.add(
            Profile(
                id=admin_id,
                email="admin@pramaansetu.com",
                full_name="PramaanSetu Admin",
                account_status=AccountStatus.ACTIVE,
            )
        )
        sess.add(
            UserRole(
                user_id=admin_id,
                role=UserRoleType.SUPER_ADMIN,
                status=RoleGrantStatus.ACTIVE,
            )
        )
        sess.commit()

    admin_hdr = _auth_headers(priv_key, sub=admin_id, email="admin@pramaansetu.com")

    # 1. Register patient, institution, and doctor
    pat_reg = api_client.post(
        "/api/v1/auth/register/patient",
        json={
            "full_name": "Rohan Kulkarni",
            "email": "rohan.pat@example.com",
            "phone": "9811112222",
            "password": "StrongPassword!123",
        },
    )
    assert pat_reg.status_code == 201, pat_reg.text
    patient_id = auth_store["rohan.pat@example.com"]
    pat_hdr = _auth_headers(priv_key, sub=patient_id, email="rohan.pat@example.com")

    inst_reg = api_client.post(
        "/api/v1/auth/register/institution",
        json={
            "institution_name": "Sahyadri Diagnostics",
            "institution_type": "DIAGNOSTIC_LAB",
            "official_email": "lab@sahyadri.org",
            "contact_number": "9822223333",
            "registration_number": "MH-LAB-901",
            "address_summary": "Pune, Maharashtra",
            "representative_name": "Dr. Kavita Rao",
            "representative_designation": "Director",
            "representative_email": "kavita@sahyadri.org",
            "representative_phone": "9822223334",
            "password": "StrongPassword!123",
        },
    )
    assert inst_reg.status_code == 201, inst_reg.text
    inst_user_id = auth_store["kavita@sahyadri.org"]
    inst_hdr = _auth_headers(priv_key, sub=inst_user_id, email="kavita@sahyadri.org")
    inst_id = inst_reg.json()["user"]["institution"]["id"]

    doc_reg = api_client.post(
        "/api/v1/auth/register/doctor",
        json={
            "full_name": "Dr. Meera Deshmukh",
            "email": "meera.doc@example.com",
            "phone": "9833334444",
            "medical_registration_number": "MMC-44821",
            "registering_council": "Maharashtra Medical Council",
            "specialization": "Pathology",
            "affiliated_institution_name": "Sahyadri Diagnostics",
            "password": "StrongPassword!123",
        },
    )
    assert doc_reg.status_code == 201, doc_reg.text
    doc_user_id = auth_store["meera.doc@example.com"]
    doc_hdr = _auth_headers(priv_key, sub=doc_user_id, email="meera.doc@example.com")
    doc_profile_id = doc_reg.json()["user"]["doctor_profile"]["id"]

    # 2. Admin approves institution and verifies doctor
    assert (
        api_client.post(
            f"/api/v1/admin/institutions/{inst_id}/approve", headers=admin_hdr
        ).status_code
        == 200
    )
    assert (
        api_client.post(
            f"/api/v1/admin/doctors/{doc_profile_id}/approve", headers=admin_hdr
        ).status_code
        == 200
    )

    # 3. Patient creates a report request to Sahyadri Diagnostics
    req_resp = api_client.post(
        "/api/v1/patients/me/report-requests",
        headers=pat_hdr,
        json={
            "institution_id": inst_id,
            "report_type": "Complete Blood Count",
            "test_date": "2026-12-14",
            "reference_number": "LAB-REF-77",
            "patient_message": "Morning fasting sample",
        },
    )
    assert req_resp.status_code == 201
    req_id = req_resp.json()["id"]

    # 4. Hospital verifies patient association before issuance
    assoc_resp = api_client.post(
        f"/api/v1/institutions/me/patients/{patient_id}/associate", headers=inst_hdr
    )
    assert assoc_resp.status_code == 200, assoc_resp.text

    # 5. Hospital issues encrypted PDF fulfilling the request
    pdf_v1 = b"%PDF-1.4\n%PramaanSetu Test Report V1\nHemoglobin: 14.2 g/dL\n%%EOF\n"
    sha_v1 = hashlib.sha256(pdf_v1).hexdigest()

    bad_upload = api_client.post(
        "/api/v1/reports",
        headers=inst_hdr,
        data={
            "patient_user_id": str(patient_id),
            "report_title": "Bad Upload",
            "report_category": "Hematology",
            "report_date": "2026-12-14",
            "report_request_id": req_id,
        },
        files={"file": ("malware.exe", b"MZ-not-a-pdf", "application/octet-stream")},
    )
    assert bad_upload.status_code == 422

    issue_resp = api_client.post(
        "/api/v1/reports",
        headers=inst_hdr,
        data={
            "patient_user_id": str(patient_id),
            "report_title": "Complete Blood Count Panel",
            "report_category": "Hematology",
            "report_date": "2026-12-14",
            "reference_number": "LAB-REF-77",
            "report_request_id": req_id,
        },
        files={"file": ("cbc-report.pdf", pdf_v1, "application/pdf")},
    )
    assert issue_resp.status_code == 201, issue_resp.text
    report_data = issue_resp.json()
    report_id = report_data["id"]
    verification_id = report_data["verification_id"]
    assert report_data["current_version"]["document_sha256"] == sha_v1
    assert report_data["institution_name"] == "Sahyadri Diagnostics"

    assert len(storage_objects) == 1
    stored_blob = next(iter(storage_objects.values()))
    assert b"Hemoglobin" not in stored_blob
    assert stored_blob != pdf_v1

    pat_reqs = api_client.get("/api/v1/patients/me/report-requests", headers=pat_hdr).json()
    assert pat_reqs[0]["status"] == "FULFILLED"
    assert pat_reqs[0]["linked_report_id"] == report_id

    # 6. Patient retrieves and downloads report; Admin cannot open clinical file
    view_res = api_client.get(
        f"/api/v1/reports/{report_id}/document?download=false", headers=pat_hdr
    )
    assert view_res.status_code == 200
    assert view_res.content == pdf_v1

    dl_res = api_client.get(
        f"/api/v1/reports/{report_id}/document?download=true", headers=pat_hdr
    )
    assert dl_res.status_code == 200
    assert dl_res.content == pdf_v1

    admin_dl_res = api_client.get(
        f"/api/v1/reports/{report_id}/document?download=false", headers=admin_hdr
    )
    assert admin_dl_res.status_code == 403
    assert admin_dl_res.json()["error"]["code"] == "ADMIN_CLINICAL_CONTENT_RESTRICTED"

    # 7. Public Verification Engine checks (zero PII)
    lookup_res = api_client.get(f"/api/v1/verify/{verification_id}")
    assert lookup_res.status_code == 200
    lookup_body = lookup_res.json()
    assert lookup_body["verdict"] == "REGISTERED_RECORD_FOUND"
    assert lookup_body["issuer_name"] == "Sahyadri Diagnostics"
    assert "Rohan Kulkarni" not in json.dumps(lookup_body)

    verify_ok = api_client.post(
        f"/api/v1/verify/{verification_id}/file",
        files={"file": ("cbc-report.pdf", pdf_v1, "application/pdf")},
    )
    assert verify_ok.status_code == 200
    assert verify_ok.json()["verdict"] == "DOCUMENT_INTEGRITY_VERIFIED"

    tampered_pdf = pdf_v1.replace(b"14.2", b"99.9")
    verify_bad = api_client.post(
        f"/api/v1/verify/{verification_id}/file",
        files={"file": ("tampered.pdf", tampered_pdf, "application/pdf")},
    )
    assert verify_bad.status_code == 200
    assert verify_bad.json()["verdict"] == "DOCUMENT_HASH_MISMATCH"

    # 8. Patient shares report with verified doctor (view-only first)
    approved_docs = api_client.get("/api/v1/doctors/approved", headers=pat_hdr).json()
    assert len(approved_docs) == 1
    assert approved_docs[0]["user_id"] == str(doc_user_id)

    share_res = api_client.post(
        "/api/v1/shares",
        headers=pat_hdr,
        json={
            "report_id": report_id,
            "doctor_user_id": str(doc_user_id),
            "duration_hours": 24,
            "can_download": False,
        },
    )
    assert share_res.status_code == 201
    grant_id = share_res.json()["id"]

    doc_reports = api_client.get("/api/v1/doctors/me/authorized-reports", headers=doc_hdr).json()
    assert len(doc_reports) == 1
    assert doc_reports[0]["can_download"] is False

    assert (
        api_client.get(
            f"/api/v1/reports/{report_id}/document?download=false", headers=doc_hdr
        ).status_code
        == 200
    )
    assert (
        api_client.get(
            f"/api/v1/reports/{report_id}/document?download=true", headers=doc_hdr
        ).status_code
        == 403
    )

    assert api_client.post(f"/api/v1/shares/{grant_id}/revoke", headers=pat_hdr).status_code == 200
    assert (
        api_client.get(
            f"/api/v1/reports/{report_id}/document?download=false", headers=doc_hdr
        ).status_code
        == 403
    )
    assert api_client.get("/api/v1/doctors/me/authorized-reports", headers=doc_hdr).json() == []

    # 9. Doctor requests access by verification ID -> Patient approves
    ar_res = api_client.post(
        "/api/v1/access-requests",
        headers=doc_hdr,
        json={
            "verification_id": verification_id,
            "purpose": "Pre-operative clinical consultation review",
            "requested_duration_hours": 48,
        },
    )
    assert ar_res.status_code == 201
    ar_id = ar_res.json()["id"]

    approve_ar = api_client.post(f"/api/v1/access-requests/{ar_id}/approve", headers=pat_hdr)
    assert approve_ar.status_code == 200
    assert (
        api_client.get(
            f"/api/v1/reports/{report_id}/document?download=true", headers=doc_hdr
        ).status_code
        == 200
    )

    # 10. Corrected version v2 + Verification of v1 vs v2 + Revocation
    pdf_v2 = b"%PDF-1.4\n%PramaanSetu Test Report V2\nHemoglobin: 14.4 g/dL\n%%EOF\n"
    v2_res = api_client.post(
        f"/api/v1/reports/{report_id}/versions",
        headers=inst_hdr,
        data={"correction_note": "Corrected analyzer calibration reading"},
        files={"file": ("cbc-report-v2.pdf", pdf_v2, "application/pdf")},
    )
    assert v2_res.status_code == 201
    assert len(v2_res.json()["versions"]) == 2
    assert (
        api_client.post(
            f"/api/v1/verify/{verification_id}/file",
            files={"file": ("cbc-v1.pdf", pdf_v1, "application/pdf")},
        ).json()["verdict"]
        == "REPORT_SUPERSEDED"
    )
    assert (
        api_client.post(
            f"/api/v1/verify/{verification_id}/file",
            files={"file": ("cbc-v2.pdf", pdf_v2, "application/pdf")},
        ).json()["verdict"]
        == "DOCUMENT_INTEGRITY_VERIFIED"
    )

    revoke_res = api_client.post(
        f"/api/v1/reports/{report_id}/revoke",
        headers=inst_hdr,
        json={"reason": "Sample mislabeling discovered during QA audit"},
    )
    assert revoke_res.status_code == 200
    assert (
        api_client.get(f"/api/v1/verify/{verification_id}").json()["verdict"] == "REPORT_REVOKED"
    )
    assert (
        api_client.get(
            f"/api/v1/reports/{report_id}/document?download=false", headers=doc_hdr
        ).status_code
        == 403
    )

    # 11. Admin telemetry counts and drilldowns reflect real activity
    stats = api_client.get("/api/v1/admin/stats", headers=admin_hdr).json()
    assert stats["total_issued_reports"] == 1
    assert stats["completed_report_requests"] == 1
    assert stats["report_views_count"] >= 2
    assert stats["report_downloads_count"] >= 2

    assert len(api_client.get("/api/v1/admin/sharing-grants", headers=admin_hdr).json()) == 2
    assert (
        len(api_client.get("/api/v1/admin/verification-events", headers=admin_hdr).json()) >= 6
    )
