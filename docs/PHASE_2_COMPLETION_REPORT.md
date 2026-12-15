# PramaanSetu — Phase 2 Completion Report

**Project**: PramaanSetu (*Verify • Share • Trust in Healthcare*)  
**Phase**: Phase 2 — Complete Backend and Database Integration  
**Baseline Git Checkpoint**: `v0.1.1` (`78d64dcfbff35d2adda5cecb2785e7edef282845`, branch `main` — unchanged)  
**Report Date**: 2026-12-12  

---

## 1. Executive Summary

Phase 2 establishes PramaanSetu's modular FastAPI backend architecture, 16-table SQLAlchemy 2.0 domain schema, production-conscious Alembic migration pipeline, deny-by-default PostgreSQL Row Level Security (RLS), private Supabase Storage bucket foundation, real database readiness checks, standardized error envelopes with correlation IDs, fail-closed API endpoint contracts, and non-duplicating frontend health/readiness integration.

No Phase 3+ functionality (real Supabase JWT user authentication, AES-256-GCM report issuance, smart contract execution, or public report sharing) was simulated or prematurely unlocked. All changes remain local and uncommitted awaiting manual review, leaving tag `v0.1.1` intact.

### Implementation Status Breakdown

- **Implemented & Verified Functionality**:
  - Modular FastAPI core (`config.py`, `database.py`, `logging.py`, `exceptions.py`, `security.py`, `dependencies.py`), explicit CORS allowlist (`http://localhost:5173`, `https://pramaansetu-frontend.vercel.app`), `CorrelationIdMiddleware` (`X-Correlation-ID`), JSON structured logging with secret redaction, and standardized `{"error": ...}` envelopes.
  - All 16 SQLAlchemy 2.0 ORM models, foreign keys (including deferred circular `fk_medical_reports_current_version_id`), composite indexes, unique constraints, check constraints, and repository abstractions.
  - Alembic migrations `0001_phase2_initial_schema`, `0002_phase2_rls_and_audit_guard`, and `0003_phase2_1_hardening` applied to the configured Supabase PostgreSQL database (`0003_phase2_1_hardening (head)`), plus isolated upgrade/downgrade/re-upgrade verification.
  - Deny-by-default RLS (`relrowsecurity = true`, 0 permissive policies, `PUBLIC`/`anon`/`authenticated` privileges revoked) verified via live PostgREST (`401 / SQLSTATE 42501`), plus append-only triggers `trg_audit_events_prevent_mutation` (`public.audit_events`) and `trg_report_versions_prevent_overwrite` (`public.report_versions`) and non-privileged `pramaansetu_runtime` role template (`rolbypassrls = false`).
  - Private Supabase Storage buckets `medical-reports` and `institution-verification` provisioned and verified (`public = false`, `storage.objects` RLS enabled, anonymous listing `[]`, public GET `400`, anonymous PDF upload `403` RLS violation).
  - Live `GET /health`, `GET /api/v1/health`, `GET /api/v1/ready` (`SELECT 1` probe against live Supabase PostgreSQL), fail-closed `401` protected endpoints, and frontend `apiClient.ts` / `health.ts` / `DevPortalsPage.tsx` integration.
- **Implemented with Mocked / Isolated Verification (No Destructive Tests Run on Supabase)**:
  - PostgreSQL constraint/rollback tests and storage bucket provisioning client tests run against isolated temporary SQLite databases (with `PRAGMA foreign_keys=ON`) and mocked HTTP transports (`httpx.MockTransport`) rather than mutating the main Supabase project.
  - `MIGRATION_DATABASE_URL` separation and `sslmode=verify-full` + `sslrootcert` normalization paths are unit-tested; local `backend/.env` uses the development Session Pooler `DATABASE_URL` (`sslmode=require`) fallback.
- **Schema Foundations for Future Phases**:
  - Tables and repositories prepared for Supabase Auth UUID mapping (`profiles`, `user_roles`, `patient_profiles`, `doctor_profiles`), KYC onboarding (`institutions`, `institution_memberships`, `institution_documents`, `patient_associations`), encrypted report versioning (`medical_reports`, `report_versions`), Web3.py tracking (`blockchain_transactions`), consent tokens (`access_requests`, `sharing_grants`), and telemetry/audit (`verification_events`, `notifications`, `audit_events`).
- **Not Yet Implemented (Phases 3–10)**:
  - Live Supabase Auth JWT validation & RBAC resolution (Phase 3), AES-256-GCM report upload/encryption/streaming (Phase 4), Solidity registry & Web3.py transaction relayer (Phase 5), public verification engine (Phase 6), consent sharing link redemption (Phase 7), notifications/admin workflows (Phase 8), cloud backend deployment (Phase 10).

---

## 2. Implemented Backend Architecture

```text
backend/
  alembic.ini
  alembic/
    env.py
    script.py.mako
    versions/
      0001_phase2_initial_schema_phase2_initial_schema.py
      0002_phase2_rls_and_audit_guard.py
  app/
    main.py
    core/
      config.py          # Settings, URI normalization, MIGRATION_DATABASE_URL, CORS guard
      database.py        # Engine pooling, get_db() rollback/cleanup, SELECT 1 readiness check
      exceptions.py      # AppError hierarchy & credential-safe JSON error handlers
      logging.py         # JSON logs, secret redaction filter, CorrelationIdMiddleware
      security.py        # SHA-256 token/IP hashing & fail-closed Phase 2 auth stub
    api/
      dependencies.py    # AppSettings, DbSession, CurrentUser (fail-closed)
      v1/
        router.py
        endpoints/       # health, auth, users, patients, doctors, institutions,
                         # reports, verification, sharing, notifications, admin, audit
    models/              # base, enums, identity, institutions, reports, blockchain, sharing, monitoring
    schemas/             # common, health, domain
    repositories/        # base, identity, institutions, reports, sharing, monitoring
    services/            # health_service, storage_service
    integrations/supabase/
      storage.py         # Private Storage REST client & deterministic object path builders
    utils/
      identifiers.py     # Correlation ID sanitization & SHA-256 helpers
  tests/                 # conftest + 6 isolated test modules (33 tests)
```

---

## 3. Created Database Tables (16 Application Tables)

1. `profiles` — Supabase Auth UUID-linked identity profile (`id`, `email`, `full_name`, `phone`, `account_status`, `email_verified_at`, `mfa_enabled`, UTC timestamps; zero password columns).
2. `user_roles` — `(user_id, role)` unique server-authoritative role assignments.
3. `patient_profiles` — Non-PII `patient_reference_code` (`UNIQUE`), DOB, blood group, emergency contact name.
4. `doctor_profiles` — `(medical_registration_number, registering_council)` unique clinical credentials & verification state.
5. `institutions` — Hospital/diagnostic lab entities, registration number (`UNIQUE`), optional `issuer_wallet_address`, approval state, `onchain_authorized`.
6. `institution_memberships` — `(institution_id, user_id)` unique institutional role bindings.
7. `institution_documents` — KYC verification artifact metadata, SHA-256 digest, and private `storage_object_path`.
8. `patient_associations` — `(institution_id, patient_user_id)` unique institution-patient association state.
9. `medical_reports` — Report header with `verification_id` (`UNIQUE`), `patient_user_id`, `institution_id`, `issued_by_user_id`, deferred `current_version_id`, and lifecycle status (`RESTRICT` FKs).
10. `report_versions` — Append-only version metadata with `(report_id, version_number)` uniqueness, `document_sha256`, `commitment_salt_hex`, `onchain_commitment_hex` (`UNIQUE`), wrapped DEK/IV/tag, and private storage pointer (`RESTRICT` FKs).
11. `blockchain_transactions` — Queued/submitted/confirmed/failed EVM transaction audit & retry tracking (`tx_hash` nullable/unique; zero fake hashes).
12. `access_requests` — Doctor access requests with distinct-party check (`requester_doctor_id <> patient_user_id`) and duration check (`1..8760` hours).
13. `sharing_grants` — Time-limited grants storing `share_token_digest` (`CHAR(64)` SHA-256 hex digest, `UNIQUE`) instead of plaintext share tokens, with `expires_at > valid_from` check.
14. `verification_events` — Public/assisted verification attempt outcomes without patient PII.
15. `notifications` — Portal notification queue with unread composite index.
16. `audit_events` — Append-oriented security & governance audit log with `JSONB` metadata in PostgreSQL and mutation guard trigger.

---

## 4. Actual Migration Revision

- Verified via `.\.venv\Scripts\alembic.exe current` on live Supabase PostgreSQL:
  `0003_phase2_1_hardening (head)`
- Revision chain:
  1. `0001_phase2_initial_schema` — Creates all 16 application tables, composite indexes, unique/check constraints, and deferred circular FK `fk_medical_reports_current_version_id`.
  2. `0002_phase2_rls_and_audit_guard` — Enables RLS and revokes `PUBLIC`/`anon`/`authenticated` privileges on all 16 tables + `alembic_version`, and creates trigger `trg_audit_events_prevent_mutation`.
  3. `0003_phase2_1_hardening` — Creates `trg_report_versions_prevent_overwrite` preventing immutable column overwrites and deletes on `report_versions`, and provisions non-privileged `NOLOGIN` role `pramaansetu_runtime` (`NOBYPASSRLS`, no DDL, column-scoped `UPDATE` only on `anchor_status`/`version_status`).
- See [PHASE_2_1_VALIDATION_REPORT.md](file:///c:/Users/PRANAV%20GAIKWAD/OneDrive/Desktop/PramaanSetu/docs/PHASE_2_1_VALIDATION_REPORT.md) for full Phase 2.1 TLS, runtime role, PostgreSQL integration suite, and readiness benchmark findings.

---

## 5. Database Relationship & Connectivity Verification

- Verified `sqlalchemy.orm.configure_mappers()` passes with zero ambiguous foreign key errors.
- Verified live `SELECT 1` readiness via Uvicorn (`GET /api/v1/ready`) returning HTTP `200`, `"status": "ready"`, and measured database latency (`1880.38 ms`).
- **TLS Verification Classification**: Verified client-side `psycopg` `conn.pgconn.ssl_in_use == True` against Supabase Supavisor Session Pooler (port `5432`) with `?sslmode=require`. Because `sslmode=require` (without `verify-full` + `sslrootcert`) provides encrypted transport without cryptographic server certificate identity pinning, `/api/v1/ready` honestly reports `"tls_status": "tls_encrypted_transport_only (require)"`. Additionally, `pg_stat_ssl` inside Supavisor sessions reports `false` for the internal VPC hop behind Supavisor.

---

## 6. Actual RLS and Permission Verification

- Live PostgreSQL catalog query on `pg_class` confirmed `relrowsecurity = true` (`relforcerowsecurity = false`) across all `16` application tables plus `alembic_version` (`17` tables total).
- `pg_policies` in `public` returned `[]` (zero permissive policies — deny-by-default).
- `information_schema.role_table_grants` for `('PUBLIC', 'anon', 'authenticated')` returned `[]`.
- `pg_trigger` on `public.audit_events` confirmed `('trg_audit_events_prevent_mutation', 'O')`.
- **Supabase Roles & RLS Bypass Notice**:
  - `anon`: `rolsuper = false`, `rolbypassrls = false`
  - `authenticated`: `rolsuper = false`, `rolbypassrls = false`
  - `postgres`: `rolsuper = false`, `rolbypassrls = true`
  - `service_role`: `rolsuper = false`, `rolbypassrls = true`
- Live PostgREST probe with `SUPABASE_PUBLISHABLE_KEY` against `/rest/v1/medical_reports?select=id` returned HTTP `401`: `{"code":"42501","details":null,"hint":"Grant the required privileges..."}`.
- Audit immutability note: `trg_audit_events_prevent_mutation` prevents `UPDATE`/`DELETE` on `audit_events` for application operations, but privileged database superusers/owners retain DDL ability to alter triggers or bypass RLS.

---

## 7. Private Storage Bucket Verification

Provisioned and verified on live Supabase Storage:
- `medical-reports`: `exists=True`, `public=False`, `file_size_limit=15728640` (15 MiB headroom for AES-256-GCM ciphertext over 10 MiB uploads), `allowed_mime_types=['application/octet-stream', 'application/pdf', 'image/png', 'image/jpeg']`.
- `institution-verification`: `exists=True`, `public=False`, `file_size_limit=10485760` (10 MiB), `allowed_mime_types=['application/pdf', 'image/png', 'image/jpeg']`.
- `storage.objects` RLS verified enabled (`True`) with `0` permissive policies (`[]`).
- Anonymous PostgREST/Storage probes confirmed:
  - `POST /storage/v1/object/list/{bucket}` -> `200` with `[]` (no objects visible).
  - `GET /storage/v1/object/public/{bucket}/nonexistent.pdf` -> `400` (not public).
  - `POST /storage/v1/object/{bucket}/anon-test.pdf` (`application/pdf`) -> `400` (`statusCode: "403"`, `"new row violates row-level security policy"`).
- Object naming conventions:
  - `institutions/{institution_id}/reports/{report_id}/v{version_number}/{object_id}.enc`
  - `institutions/{institution_id}/verification/{document_type}/{object_id}.{ext}`

---

## 8. Implemented API Endpoints

- **Implemented & Live**:
  - `GET /health` -> `200 OK`
  - `GET /api/v1/health` -> `200 OK`
  - `GET /api/v1/ready` -> `200 OK` (`503` when DB unavailable, zero leaked credentials/DSNs)
- **Fail-Closed Contract Foundations (`401 AUTHENTICATION_REQUIRED`)**:
  - `/api/v1/auth/session`, `/api/v1/auth/role-onboarding`
  - `/api/v1/users/me`, `/api/v1/users/me/profile`
  - `/api/v1/patients/me`, `/api/v1/doctors/me`
  - `/api/v1/institutions` (`POST`), `/api/v1/institutions/me`, `/api/v1/institutions/me/members`
  - `/api/v1/reports` (`GET`, `POST`), `/api/v1/reports/{report_id}`, `/api/v1/reports/{report_id}/versions` (`GET`, `POST`), `/api/v1/reports/{report_id}/revoke`
  - `/api/v1/access-requests` (`POST`, `GET`), `/api/v1/access-requests/{request_id}/approve`, `/api/v1/access-requests/{request_id}/reject`
  - `/api/v1/shares` (`POST`, `GET`), `/api/v1/shares/{grant_id}/revoke`
  - `/api/v1/notifications` (`GET`), `/api/v1/notifications/{notification_id}/read`
  - `/api/v1/admin/institutions` (`GET`, `approve`, `reject`, `revoke`), `/api/v1/admin/analytics`
  - `/api/v1/blockchain/transactions`, `/api/v1/blockchain/transactions/{tx_id}/retry`
  - `/api/v1/audit/events`
- **Explicit Pending Foundations (`501`)**:
  - `GET /api/v1/verify/{verification_id}`, `POST /api/v1/verify/{verification_id}/file` -> `501 VERIFICATION_ENGINE_PENDING`
  - `GET /api/v1/shares/token/{token}` -> `501 SHARING_LINKS_NOT_ENABLED`

---

## 9. Frontend Integration Changes

- Preserved the complete existing landing page, branding, login pages, registration flows, dashboards, and public verification UI unchanged.
- Updated [apiClient.ts](file:///c:/Users/PRANAV%20GAIKWAD/OneDrive/Desktop/PramaanSetu/frontend/src/services/apiClient.ts) (`resolveApiBaseUrl`, `buildApiUrl`, `apiRequest`) to strip trailing slashes and `/api/v1` suffixes so paths never duplicate `/api/v1`, surface clean `NETWORK_UNAVAILABLE` errors, and reject `localhost` in production builds (`https://pramaansetu-frontend.vercel.app/` continues working standalone).
- Updated [health.ts](file:///c:/Users/PRANAV%20GAIKWAD/OneDrive/Desktop/PramaanSetu/frontend/src/services/health.ts) with `fetchBackendReadiness()` handling HTTP `200` and `503` readiness payloads cleanly.
- Connected [DevPortalsPage.tsx](file:///c:/Users/PRANAV%20GAIKWAD/OneDrive/Desktop/PramaanSetu/frontend/src/pages/dev/DevPortalsPage.tsx) (development-only route `/dev/portals`, still gated out in production builds) to live `/api/v1/health` and `/api/v1/ready` via TanStack Query with loading, ready, unavailable, and error states.

---

## 10. Backend Test Results

- `.\.venv\Scripts\python.exe -m ruff check app tests`: **PASS** (`All checks passed!`)
- `.\.venv\Scripts\python.exe -m pytest -v`: **PASS** (`33 passed`, `0 failed`, `1` Starlette `TestClient` `httpx2` deprecation warning in `12.66s`)
  - Covered: `/health`, `/api/v1/health`, `/api/v1/ready` (`200`, unconfigured `503`, failing DB `503` credential redaction), URI normalization, TLS classification tiers, `MIGRATION_DATABASE_URL` fallback, log redaction, all 16 models & relationships, duplicate/check constraint enforcement, `RESTRICT` FK delete protection, session rollback, Alembic isolated `upgrade head` -> `downgrade base` -> `upgrade head`, fail-closed `401` on all protected endpoints, `501` verification/share gates, CORS preflight (`localhost:5173` & `pramaansetu-frontend.vercel.app`), wildcard CORS rejection, storage object path validation, and private bucket enforcement (`MockTransport`).
- Live Uvicorn probe against Supabase PostgreSQL (`127.0.0.1:8019`): **PASS** (`/health` `200`, `/api/v1/health` `200`, `/api/v1/ready` `200`, `/api/v1/reports` `401`, `/api/v1/verify/PS-DEMO-2026-001` `501`).

---

## 11. Frontend Test Results

- `npm.cmd --prefix frontend run format:check`: **PASS** (`All matched files use Prettier code style!`)
- `npm.cmd --prefix frontend run typecheck`: **PASS** (`tsc -b --noEmit` exited `0`)
- `npm.cmd --prefix frontend run lint`: **PASS** (`eslint .` exited `0`, 0 warnings)
- `npm.cmd --prefix frontend run test`: **PASS** (`4` test files, `26 passed` in `10.21s`: `phase2.test.tsx` `4`, `phase1_1.test.tsx` `9`, `App.test.tsx` `1`, `phase1.test.tsx` `12`)

---

## 12. Production Build Results

- `npm.cmd --prefix frontend run build`: **PASS** (`2116` modules transformed, emitted code-split bundles to `frontend/dist/` in `4.85s`).

---

## 13. Security Audit Findings

- **Git Ignore Enforcement**: Verified `backend/.env` and `frontend/.env.local` ignored via `git check-ignore -v`.
- **Secret Scan**: Scanned `backend/app`, `backend/alembic`, `frontend/src`, `frontend/dist`, and `docs` (`NON_TEST_SECRET_HITS: []`): zero leaked credentials, Supabase secret keys, JWTs, or database passwords.
- **Public Exposure**: Zero patient records or private report files exposed; PostgREST `anon` denied (`401`); Storage buckets `medical-reports` and `institution-verification` private with RLS denying anonymous listing/uploads/reads.
- **Authentication / Simulation**: Zero auth bypasses, zero fake blockchain transactions, zero fake report verifications. Protected endpoints return `401` with correlation IDs and sanitized error envelopes.

---

## 14. Remaining Limitations

1. **Privileged Runtime DB Role (`postgres`)**: Local development `DATABASE_URL` connects via `postgres`, which has `rolbypassrls = true` on Supabase. Production hardening should provision a dedicated non-`BYPASSRLS` runtime role or pair server-side FastAPI RBAC with explicit session claims while keeping `postgres` strictly server-side.
2. **TLS Server Identity Verification**: Default `?sslmode=require` encrypts transport without verifying the Supavisor certificate CA chain (`sslmode=verify-full` + `sslrootcert`).
3. **Authentication & Domain Logic Pending**: Full Supabase Auth JWT middleware, report upload/encryption, blockchain anchoring, live verification, and consent sharing remain scheduled for Phases 3–8.
4. **Local Database Readiness in CI**: `.github/workflows/ci.yml` executes the isolated Pytest suite without external Supabase credentials, ensuring clean CI pass while live Supabase integration is verified explicitly against `backend/.env`.

---

## 15. Changed & Created Files

- **Modified**: `README.md`, `backend/.env.example`, `backend/requirements.txt`, `backend/app/main.py`, `backend/app/core/config.py`, `backend/app/db/__init__.py`, `backend/app/api/v1/router.py`, `backend/app/api/v1/endpoints/health.py`, `backend/app/models/__init__.py`, `backend/app/schemas/__init__.py`, `backend/app/schemas/health.py`, `backend/tests/test_health.py`, `docs/API_SPECIFICATION.md`, `docs/DATABASE_DESIGN.md`, `docs/DEVELOPMENT_ROADMAP.md`, `docs/SECURITY_ARCHITECTURE.md`, `docs/SYSTEM_ARCHITECTURE.md`, `frontend/src/pages/dev/DevPortalsPage.tsx`, `frontend/src/services/apiClient.ts`, `frontend/src/services/health.ts`, `frontend/src/test/phase1_1.test.tsx`.
- **Created**: `backend/alembic.ini`, `backend/alembic/env.py`, `backend/alembic/script.py.mako`, `backend/alembic/versions/0001_phase2_initial_schema_phase2_initial_schema.py`, `backend/alembic/versions/0002_phase2_rls_and_audit_guard.py`, `backend/alembic/versions/0003_phase2_1_hardening.py`, `backend/app/api/dependencies.py`, `backend/app/api/v1/endpoints/{admin,audit,auth,doctors,institutions,notifications,patients,reports,sharing,users,verification}.py`, `backend/app/core/{database,exceptions,logging,security}.py`, `backend/app/integrations/__init__.py`, `backend/app/integrations/supabase/{__init__,storage}.py`, `backend/app/models/{base,blockchain,enums,identity,institutions,monitoring,reports,sharing}.py`, `backend/app/repositories/{__init__,base,identity,institutions,monitoring,reports,sharing}.py`, `backend/app/schemas/{common,domain}.py`, `backend/app/services/{health_service,storage_service}.py`, `backend/app/utils/{__init__,identifiers}.py`, `backend/tests/{conftest,test_api_security_and_contracts,test_database_connectivity,test_migrations,test_models_and_constraints,test_postgres_integration,test_storage_foundation}.py`, `frontend/src/test/phase2.test.tsx`, `docs/PHASE_2_COMPLETION_REPORT.md`, `docs/PHASE_2_1_VALIDATION_REPORT.md`.

---

## 16. Phase 3 Readiness Assessment

**Status: READY FOR PHASE 3 (Authentication & RBAC) UPON MANUAL REVIEW.**  
The database schema (`16` tables), Alembic migration pipeline (`0002_phase2_rls_and_audit_guard`), deny-by-default RLS, private storage buckets (`medical-reports`, `institution-verification`), SQLAlchemy repository boundaries, standardized error handling, and fail-closed `CurrentUser` dependencies are verified and ready for Phase 3 Supabase Auth JWT verification and role workflows.
