# PramaanSetu — Prototype Final Readiness Report

**Date:** 2026-12-16
**Production Branch:** `main`
**Live Frontend URL:** `https://pramaansetu-frontend.vercel.app/`
**Live Backend API URL:** `https://pramaansetu-api-two.vercel.app`
**GitHub Repository:** `https://github.com/Pranavgaikwad007/PramaanSetu`
**GitHub Actions `main` CI Run (4/4 jobs green):** `https://github.com/Pranavgaikwad007/PramaanSetu/actions/runs/49615100723`

---

## 1. Delivered Capabilities (Full-Stack Live Deployment)

### Authentication & Portal Separation
- **Separate Public Registration Portals (`/get-started`):** Patient (`/patient/register`), Doctor (`/doctor/register`), Hospital & Diagnostic Laboratory (`/institution/register`).
- **Separate Admin Login (`/admin/login`):** Dedicated `Admin Login` button in desktop and mobile upper navigation bars; self-registration disabled permanently; server-side `SUPER_ADMIN` role enforcement.
- **Permanent Administrator Provisioned:** `admin@pramaansetu.com` (`SUPER_ADMIN`, `"PramaanSetu Administrator"`) provisioned in Supabase Auth + PostgreSQL.
  - **Private credential retrieval (gitignored):** `backend/secrets/admin_credentials.txt` (never committed to Git or exposed in logs).
- **Supabase Auth JWT Verification:** FastAPI validates ES256/RS256 JWKS tokens cleanly and pairs every request with database RBAC + transaction-local PostgreSQL RLS context (`app.request_ctx`, `app.actor_user_id`, `app.actor_role`, `app.institution_id`).

### Database Security & Storage Hardening
- **18 PostgreSQL Domain Tables (`alembic head: 0005_sprint2_rls_policies`):** Enforced UUIDs, check constraints, append-only audit/version/access triggers, and narrowly scoped RLS policies on all domain tables (`pramaansetu_runtime`).
- **Restricted Runtime Role Separation:**
  - `DATABASE_URL`: uses restricted login `pramaansetu_app` (`NOSUPERUSER`, `NOCREATEDB`, `NOCREATEROLE`, `NOBYPASSRLS`) inheriting `pramaansetu_runtime`.
  - `MIGRATION_DATABASE_URL`: separated for Alembic migrations only (not deployed to the runtime API container).
- **Private Storage:** Two private Supabase Storage buckets (`medical-reports`, `institution-verification-docs`). Plaintext files are never exposed publicly.

### Real End-to-End Prototype Workflows
1. **Live Administration Dashboard:** Real database counts (`0` when empty, error states when offline), Institution & Doctor approval queues, User/Institution/Report/Request/Access/Audit/Sharing/Verification monitoring, and single-institution drilldowns without exposing clinical PDF contents to administrators.
2. **Patient-to-Hospital Report Request Workflow:** Patients submit report requests exclusively to approved institutions; institutions see only requests addressed to their own `institution_id`, verify patient association, and fulfill requests by issuing an encrypted report.
3. **Encrypted Medical Report Issuance & Management:**
   - Approved institutions upload PDF/PNG/JPEG documents (`<= 10 MiB` local/Render; note Vercel serverless function payload limit is `4.5 MB`).
   - Backend validates file signatures, computes plaintext `SHA-256` + salted privacy commitment (`0x...`), encrypts document bytes with per-version `AES-256-GCM` DEKs wrapped by `DOCUMENT_ENVELOPE_KEY_B64`, stores ciphertext in private `medical-reports` bucket, fulfills linked `report_requests`, and cleans up uploaded storage objects on transaction failure.
   - Supports append-only corrected versions (`POST /api/v1/reports/{report_id}/versions`) and institutional revocation (`POST /api/v1/reports/{report_id}/revoke`).
   - Patient & authorized viewers decrypt and stream/download PDFs while recording real `report_access_events` (`VIEW` / `DOWNLOAD`).
4. **Public Zero-PII Verification Engine (`/verify`, `/verify/:verificationId`):**
   - Lookup by Verification ID, QR scan, or uploaded file `SHA-256` comparison (`GET /api/v1/verify/{id}`, `POST /api/v1/verify/{id}/file`, `POST /api/v1/verify/{id}/hash`).
   - Returns truthful verdicts (`DOCUMENT_INTEGRITY_VERIFIED`, `DOCUMENT_HASH_MISMATCH`, `REGISTERED_RECORD_FOUND`, `REPORT_NOT_FOUND`, `REPORT_REVOKED`, `REPORT_SUPERSEDED`, `ISSUER_NOT_TRUSTED`) with zero patient PII.
5. **Consent-Driven Doctor Sharing & Access Requests:**
   - Patients can grant time-limited access (`view-only` or `view + download`) to administrator-verified doctors (`POST /api/v1/shares`) and revoke access immediately (`POST /api/v1/shares/{grant_id}/revoke`).
   - Verified doctors can request access by Verification ID (`POST /api/v1/access-requests`), inspect authorized reports within consent bounds, and download only when permitted.
6. **Blockchain Smart Contract Foundation (`blockchain/`):**
   - `PramaanSetuRegistry.sol` (authorized issuer registry, zero-PII commitment anchoring, version supersession, revocation, verification lookup) compiled and tested via Hardhat.
   - Public verification truthfully displays blockchain anchoring status (`PENDING`) when no external testnet RPC/deployed contract transaction exists — zero fabricated transaction hashes.

---

## 2. Automated & Live Verification Summary

| Suite / Check | Scope | Latest Result |
|---|---|---|
| **GitHub Actions `main` CI** (`49615100723`) | `Frontend Checks`, `Backend Checks`, `PostgreSQL 17 Integration Tests` (0 skips), `Blockchain Checks` | **Passed (4/4 jobs)** |
| **Backend Ruff & Pytest (local)** | Security fail-closed contracts, DB/TLS config, Alembic consistency, Sprint 1 & Sprint 2 E2E | **36 passed, 3 PG-only skipped locally** |
| **Frontend Checks** | Prettier, `tsc --noEmit`, ESLint, Vitest (`29 passed`), `tsc -b && vite build` | **Passed** |
| **Blockchain Checks** | `tsc --noEmit`, Hardhat compile, Mocha/Chai contract tests (`2 passing`) | **Passed** |
| **Live Production E2E Smoke Test** | Executed against `https://pramaansetu-api-two.vercel.app` + live Supabase DB/Storage; cleaned all temporary test records afterward | **All live checks passed** |
| **Live Production Browser Check** | Verified `https://pramaansetu-frontend.vercel.app/` on desktop & mobile (`390x844`), zero console errors, zero localhost calls, route guards & `/verify` API lookup | **Passed** |

---

## 3. Owner-Only External Actions Remaining (Non-Blocking for Prototype Demo)

1. **Rotate Previously Exposed `SUPABASE_SECRET_KEY` (Supabase Dashboard):**
   - Generate a fresh secret API key in Supabase Dashboard -> Project Settings -> API, update `backend/.env` and Vercel `pramaansetu-api` env vars (`SUPABASE_SECRET_KEY`), and redeploy `pramaansetu-api`.
2. **Enable Full Server-Identity TLS (`sslmode=verify-full`):**
   - Download `prod-ca-2021.crt` from Supabase Dashboard -> Database -> SSL Configuration, save locally at `backend/certs/prod-ca-2021.crt`, and set `DATABASE_SSL_MODE=verify-full` + `DATABASE_SSL_ROOT_CERT=backend/certs/prod-ca-2021.crt` (for Render/Docker hosts where CA files are mounted cleanly). Current live deployment uses `sslmode=require` (encrypted transport).
3. **Optional External Blockchain Testnet Deployment:**
   - Configure `SEPOLIA_RPC_URL` and funded `DEPLOYER_PRIVATE_KEY` to deploy `PramaanSetuRegistry.sol` to Ethereum Sepolia and wire `BLOCKCHAIN_RPC_URL` + `CONTRACT_ADDRESS` on the backend.
4. **Optional Dedicated Always-On Backend Host (Render):**
   - `render.yaml` and `backend/Procfile` remain ready if moving off Vercel Python serverless functions (e.g., to avoid cold starts or the 4.5 MB serverless body limit).

---

## 4. Suggested Demonstration Script

1. Open `https://pramaansetu-frontend.vercel.app/` and inspect desktop/mobile navigation (`Admin Login` + `Get Started` with 3 portals).
2. Register a **Hospital/Lab** (`/institution/register`), a **Doctor** (`/doctor/register`), and a **Patient** (`/patient/register`) — note pending approval blocks issuance/clinical access.
3. Sign in at `/admin/login` as `admin@pramaansetu.com` (using the password from `backend/secrets/admin_credentials.txt`) and show real database counts (`1` Patient, `1` Pending Institution, `1` Pending Doctor, `0` Reports).
4. Approve the Institution and verify the Doctor in Admin Approvals Queue.
5. As **Patient**, request a diagnostic report from the approved hospital/lab.
6. As **Institution**, inspect incoming Request Queue (isolated to your hospital), click **Verify Patient Association**, and click **Upload & Issue Report** to upload a PDF -> note request becomes `FULFILLED` and a unique `PS-2026-...` Verification ID + QR code are generated.
7. As **Patient**, view & download the decrypted PDF in **My Reports**, inspect **QR Code**, and share the report with the verified Doctor (or approve a Doctor access request).
8. Open `/verify/{verificationId}` publicly: verify the **original PDF** (`DOCUMENT_INTEGRITY_VERIFIED`) and then verify a slightly modified PDF (`DOCUMENT_HASH_MISMATCH`), confirming zero patient PII is shown.
9. As **Patient**, revoke the Doctor share and verify subsequent Doctor access is blocked immediately (`403`).
10. Return to **Admin** dashboard to inspect updated live report metadata, views, downloads, sharing grants, and public verification logs.
