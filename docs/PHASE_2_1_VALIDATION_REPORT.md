# PramaanSetu — Phase 2.1 Validation & Database Hardening Report

**Project**: PramaanSetu (*Verify • Share • Trust in Healthcare*)  
**Phase**: Phase 2.1 — Final Validation and Database Hardening  
**Baseline Git Checkpoint**: `v0.1.1` (`78d64dcfbff35d2adda5cecb2785e7edef282845`, branch `main` — unchanged)  
**Report Date**: 2026-12-12  

---

## 1. Real PostgreSQL Integration Testing (Task 1)

- **Test Suite Created**: [test_postgres_integration.py](file:///c:/Users/PRANAV%20GAIKWAD/OneDrive/Desktop/PramaanSetu/backend/tests/test_postgres_integration.py) implements isolated PostgreSQL tests covering:
  1. Clean `alembic upgrade head` from an empty database and `downgrade base`.
  2. Alembic `compare_metadata` zero-drift check against all 16 SQLAlchemy 2.0 models.
  3. Native PostgreSQL `UUID`, `TIMESTAMPTZ`, `JSONB`, unique constraints, check constraints (`access_requests`, `sharing_grants`, `report_versions`), and `ON DELETE RESTRICT` referential integrity.
  4. Duplicate report version `(report_id, version_number)` rejection and transaction rollback behavior.
  5. `audit_events` mutation/deletion blocking via `trg_audit_events_prevent_mutation`.
  6. `report_versions` immutable column overwrite/deletion blocking via `trg_report_versions_prevent_overwrite` (while permitting `anchor_status` state updates).
  7. Non-privileged runtime role boundaries (`SET LOCAL ROLE pramaansetu_runtime`, `rolbypassrls = false`, deny-by-default RLS returning 0 rows, DDL rejection).
  8. Built-in safety guard refusing execution if `TEST_DATABASE_URL` points to any `supabase.co` or `supabase.com` host.
- **Actual Execution Results**:
  - **Local Windows Host (`backend/tests/test_postgres_integration.py`)**: `3 skipped` because no local PostgreSQL, Docker, or WSL runtime is installed on this Windows machine.
  - **GitHub Actions CI (`ubuntu-latest` + `postgres:17` isolated service container, `REQUIRE_POSTGRES_TESTS=1`)**: **PASS (`completed` / `success`)** on branch `validate/phase2-1-postgres-ci` (commit `d0154a7`):
    - Workflow Run URL: `https://github.com/Pranavgaikwad007/PramaanSetu/actions/runs/48975715308`
    - Job `PostgreSQL 17 Integration Tests`: **success** — `Initialize containers` (Postgres 17 with `ci_user` / `pramaansetu_ci_test`) and `Run isolated PostgreSQL integration tests (fail if skipped)` both succeeded (`tests >= 3, skipped == 0, failures == 0, errors == 0` verified by CI assertion).
    - Job `Backend Checks`: **success** (`ruff check app tests`, `pytest`)
    - Job `Frontend Checks`: **success** (`typecheck`, `lint`, `test`, `build`)
    - Job `Blockchain Checks`: **success** (`typecheck`, `compile`, `test`)
  - **Local Docker Blocker Note (Preserved)**: Do not attempt local Docker/WSL/PostgreSQL installation on this Windows host; use the isolated GitHub Actions `postgres:17` CI job (`REQUIRE_POSTGRES_TESTS=1`) as the verified PostgreSQL integration runner:
    ```yaml
    # Triggered via .github/workflows/ci.yml on push to validate/**, main, master
    TEST_DATABASE_URL: postgresql+psycopg://ci_user:ci_only_test_password@127.0.0.1:5432/pramaansetu_ci_test
    REQUIRE_POSTGRES_TESTS: "1"
    ```

---

## 2. Runtime Database Role & Least-Privilege Separation (Task 2)

- **Inspected Active Runtime Session (`backend/.env`)**:
  - `current_user`: `postgres`, `session_user`: `postgres`, `current_database()`: `postgres`.
  - Role flags: `postgres` = `(rolsuper=False, rolinherit=True, rolcreaterole=True, rolcreatedb=True, rolcanlogin=True, rolbypassrls=True)`.
  - Finding: FastAPI runtime connections currently use Supabase's `postgres` database role, which holds table ownership, DDL capability, `CREATEROLE`, `CREATEDB`, and `BYPASSRLS`.
- **Hardening Implemented (Migration `0003_phase2_1_hardening`)**:
  - Created non-privileged capability role `pramaansetu_runtime`: `(rolsuper=False, rolcreaterole=False, rolcreatedb=False, rolbypassrls=False, rolcanlogin=False)`.
  - Revoked `CREATE ON SCHEMA public` from `PUBLIC`; granted only `USAGE ON SCHEMA public` to `pramaansetu_runtime`.
  - Granted least-privilege DML to `pramaansetu_runtime`:
    - `SELECT, INSERT, UPDATE` (no `DELETE`) on transactional/state tables.
    - Column-scoped `SELECT, INSERT, UPDATE (anchor_status, version_status)` on `report_versions`.
    - Append-only `SELECT, INSERT` on `audit_events` and `verification_events`.
  - Verified live non-privileged role denial on Supabase inside read-only transactions (`SET LOCAL ROLE anon` / `SET LOCAL ROLE authenticated` -> `InsufficientPrivilege: permission denied for table medical_reports`).
- **Config Support & Manual Credentials Separation Instructions (No Existing Credentials Modified)**:
  - `MIGRATION_DATABASE_URL` and `DATABASE_URL` separation is supported in [config.py](file:///c:/Users/PRANAV%20GAIKWAD/OneDrive/Desktop/PramaanSetu/backend/app/core/config.py).
  - To complete runtime role separation manually when ready without exposing credentials:
    1. In Supabase SQL Editor, create a restricted login role (e.g., `CREATE ROLE pramaansetu_app WITH LOGIN PASSWORD '<STRONG_OWNER_GENERATED_PASSWORD>' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;` followed by `GRANT pramaansetu_runtime TO pramaansetu_app;` — confirm Supabase Supavisor tenant routing syntax `pramaansetu_app.<PROJECT_REF>` or Supabase Postgres Role Dashboard support).
    2. Set `MIGRATION_DATABASE_URL` in `backend/.env` to the existing `postgres` migration URI.
    3. Set `DATABASE_URL` in `backend/.env` to the restricted `pramaansetu_app` runtime URI.
    4. Keep `postgres` out of long-lived runtime app containers once Phases 3+ RBAC and RLS policies are finalized.

---

## 3. TLS Certificate Verification Investigation (Task 3)

- **Observed Supavisor Certificate Chain (`aws-0-ap-south-1.pooler.supabase.com:5432`)**:
  - Probed PostgreSQL `SSLRequest` (`b'S'`) + TLS handshake directly:
    - TLS Protocol / Cipher: `TLSv1.3` / `TLS_AES_256_GCM_SHA384` (256-bit).
    - Leaf Subject: `CN=*.pooler.supabase.com,O=Supabase Inc,L=New Castle,ST=Delware,C=US`.
    - Issuer: `CN=Supabase Intermediate 2021 CA,O=Supabase Inc,L=New Castle,ST=Delware,C=US`.
    - Expiry: `2030-03-11T15:56:33+00:00`.
- **Actual `sslmode=verify-full` Test Results**:
  1. `verify-full` (default libpq): **FAILED** — missing `%APPDATA%\postgresql\root.crt`.
  2. `verify-full` (`certifi` public CA bundle): Initially failed due to a URL-encoding bug (`quote_plus` converting spaces in Windows paths `C:\Users\PRANAV GAIKWAD\...` into `+` inside `sslrootcert`). **Fixed** in [config.py](file:///c:/Users/PRANAV%20GAIKWAD/OneDrive/Desktop/PramaanSetu/backend/app/core/config.py) using `urlencode(..., quote_via=quote)` and covered by unit test `test_sslrootcert_windows_space_path_percent_encoded`.
  3. Re-tested `verify-full` (`certifi` bundle with fixed percent-encoding): **FAILED** (`SSL error: certificate verify failed`) because Supabase's Session Pooler uses a private intermediate/root CA (`Supabase Intermediate 2021 CA`) not distributed in Mozilla/`certifi`.
- **Conclusion & Required CA Setup**:
  - Current `sslmode=require` establishes encrypted `TLSv1.3` transport (`conn.pgconn.ssl_in_use == True`) against passive eavesdropping, but **does not cryptographically verify server certificate identity** (`tls_encrypted_transport_only (require)`).
  - Certificate verification was **never disabled** to force success.
  - To enable `sslmode=verify-full`, download Supabase's official root CA (`prod-ca-2021.crt`) from **Supabase Dashboard -> Project Settings -> Database -> SSL Configuration**, place it at a non-committed local path, and set `DATABASE_SSL_MODE=verify-full` and `DATABASE_SSL_ROOT_CERT=<path>`.

---

## 4. Database Performance Investigation (Task 4)

### Root Cause of `1880.38 ms` Readiness Latency
- Initial cold `psycopg.connect` over WAN to Supavisor Mumbai took **`800.7 ms`** (DNS + TCP + TLSv1.3 handshake + Supavisor auth).
- Initial cold `/api/v1/ready` request took **`1381.72 ms`** wall (`1334.31 ms` DB) in the pre-optimization benchmark (`1880.38 ms` under cold `uvicorn` startup).
- **Real Issue Identified in Warm Requests**: Before optimization, 10 sequential warm `/api/v1/ready` requests averaged **`330.06 ms` DB latency** (`median 316.22 ms`), even though a `SELECT 1` inside an already-open connection measured **`26.22–165.69 ms`** (median ~66 ms). SQLAlchemy's `with engine.connect()` combined with `pool_pre_ping=True` sent **3 WAN round trips** per `/api/v1/ready` probe (`pool_pre_ping` `SELECT 1` + implicit `BEGIN`/`SELECT 1` + implicit `ROLLBACK` on context exit).

### Evidence-Based Fix Applied
- Updated `check_database_readiness()` in [database.py](file:///c:/Users/PRANAV%20GAIKWAD/OneDrive/Desktop/PramaanSetu/backend/app/core/database.py) to run `SELECT 1` on PostgreSQL with `connection.execution_options(isolation_level="AUTOCOMMIT")`, eliminating the unnecessary `BEGIN`/`ROLLBACK` transaction round trip on the readiness probe while retaining `pool_pre_ping=True` on `engine` for connection resilience.

### Before vs. After Measurements (Cold + 10 Sequential Warm `/api/v1/ready`)

| Metric | Before Optimization | After `AUTOCOMMIT` Optimization |
| --- | --- | --- |
| Cold `psycopg.connect` | `800.7 ms` | — |
| Cold `/api/v1/ready` | `1381.72 ms` wall (`1334.31 ms` DB) | `1403.44 ms` wall (`1394.51 ms` DB) |
| Warm #1–#10 Individual DB (`ms`) | `164.08`, `299.21`, `291.08`, `312.51`, `367.35`, `444.47`, `405.50`, `319.92`, `386.54`, `309.98` | `95.39`, `95.20`, `61.08`, `68.49`, `101.99`, `149.84`, `63.91`, `48.48`, `141.69`, `193.85` |
| Warm DB Min / Median / Max | `164.08` / `316.22` / `444.47 ms` | **`48.48` / `95.30` / `193.85 ms`** (~70% median reduction) |
| Warm Wall Min / Median / Max | `168.24` / `321.44` / `448.47 ms` | **`55.10` / `103.07` / `200.56 ms`** |
| Pool Reuse Proof (`pg_backend_pid`) | `5/5` sequential checkouts returned PID `18807` (`UNIQUE_PIDS: 1`), `Pool size: 5`, `Connections in pool: 1` | `Pool size: 5`, `Connections in pool: 1`, `Current Checked out connections: 0` |

---

## 5. Database Integrity & Security Review (Task 5)

Verified directly against live Supabase PostgreSQL (`0003_phase2_1_hardening (head)`):
- **All 16 Domain Tables + `alembic_version` Present**: Verified via `pg_class` (`17` tables total), `106` constraints (`f`, `u`, `c`), with `ON DELETE RESTRICT` (`r`) enforced on clinical reports, report versions, institutions, patient/doctor ownership, blockchain tx references, access requests, sharing grants, and verification events.
- **Zero Synthetic/Fake Records**: Row counts in `profiles`, `medical_reports`, `report_versions`, `blockchain_transactions`, `sharing_grants`, `audit_events`, and `storage.objects` (in target buckets) are all `0`.
- **RLS & Role Isolation**: All `17` tables in `public` have `relrowsecurity = true` with `0` permissive policies; `PUBLIC`, `anon`, and `authenticated` have `0` table grants (`PostgREST GET /rest/v1/medical_reports` -> `401`, direct SQL under `SET LOCAL ROLE anon/authenticated` -> `InsufficientPrivilege`).
- **Immutability Triggers**:
  - `public.audit_events`: `trg_audit_events_prevent_mutation` blocks `UPDATE` and `DELETE` (`O` enabled). Note honestly that database superusers/table owners can drop triggers.
  - `public.report_versions`: `trg_report_versions_prevent_overwrite` blocks `DELETE` and prevents `UPDATE` of all 19 immutable document/crypto/ownership/version columns, allowing only `anchor_status` and `version_status` lifecycle transitions (`pramaansetu_runtime` also only holds column-scoped `UPDATE (anchor_status, version_status)` privilege).
- **Token Digests**: `sharing_grants.share_token_digest` stores 64-char SHA-256 hex digests (`CHECK (length(share_token_digest) = 64)`), never plaintext tokens.
- **Private Storage Buckets**: Both `medical-reports` (`15728640` bytes) and `institution-verification` (`10485760` bytes) verified `public = false`, `storage.objects` RLS `True`, anonymous list `200 []`, public GET `400`, anonymous PDF upload `400` (`403` RLS violation).

---

## 6. Final Regression Suite Results (Task 6)

| Check | Command | Actual Result |
| --- | --- | --- |
| Backend Ruff | `.\.venv\Scripts\python.exe -m ruff check app tests` | **PASS** (`All checks passed!`, 0 errors) |
| Backend Pytest (Local Windows) | `.\.venv\Scripts\python.exe -m pytest -v -rs` | **34 passed, 3 skipped** (`15.63s`); `test_postgres_integration.py` skipped locally without `TEST_DATABASE_URL` |
| GitHub Actions `PostgreSQL 17 Integration Tests` | `pytest tests/test_postgres_integration.py -v -rs --junitxml=pg-junit.xml` (`postgres:17`, `REQUIRE_POSTGRES_TESTS=1`) | **PASS** (`completed` / `success`, `tests >= 3, skipped == 0` verified in [Run 48975715308](https://github.com/Pranavgaikwad007/PramaanSetu/actions/runs/48975715308)) |
| GitHub Actions Full CI (`frontend`, `backend`, `blockchain`, `postgres-integration`) | Triggered on push to `validate/phase2-1-postgres-ci` (`d0154a7`) | **PASS** (`4/4` jobs `success`) |
| Live Alembic Revision | `.\.venv\Scripts\alembic.exe current` (Supabase) | **PASS** (`0003_phase2_1_hardening (head)`) |
| Frontend Prettier | `npm.cmd --prefix frontend run format:check` | **PASS** |
| Frontend TypeScript | `npm.cmd --prefix frontend run typecheck` | **PASS** (`tsc -b --noEmit` exit 0) |
| Frontend ESLint | `npm.cmd --prefix frontend run lint` | **PASS** (`0` errors, `0` warnings) |
| Frontend Vitest | `npm.cmd --prefix frontend run test` | **PASS** (`4` files, `26 passed` in `13.63s`) |
| Frontend Production Build | `npm.cmd --prefix frontend run build` | **PASS** (`2116` modules transformed in `7.22s`) |
| Secret Scan & `.gitignore` | Regex scan across `backend/app`, `backend/alembic`, `frontend/src`, `frontend/dist`, `docs` + `git check-ignore -v` | **PASS** (`NON_TEST_SECRET_HITS: []`; `.env` files ignored; `v0.1.1` tag preserved) |

---

## 7. Remaining Blockers & Phase 3 Readiness Assessment

- **Completed Integration Validation**: All 3 tests in [test_postgres_integration.py](file:///c:/Users/PRANAV%20GAIKWAD/OneDrive/Desktop/PramaanSetu/backend/tests/test_postgres_integration.py) executed and passed without skips against an isolated `postgres:17` service container in GitHub Actions ([Run 48975715308](https://github.com/Pranavgaikwad007/PramaanSetu/actions/runs/48975715308)).
- **Remaining Pending Operational Tasks (Pre-Production / Owner Action)**:
  1. **Restricted Runtime Role Cutover**: Provision a restricted Supabase login user inheriting `pramaansetu_runtime` and separate `DATABASE_URL` vs `MIGRATION_DATABASE_URL` in `backend/.env` before deploying the backend.
  2. **Full TLS Server Identity (`verify-full`)**: Download Supabase's official `prod-ca-2021.crt` CA file from Supabase Dashboard and configure `DATABASE_SSL_MODE=verify-full` + `DATABASE_SSL_ROOT_CERT`.
- **Phase 3 Readiness**:
  **READY FOR PHASE 3 (Authentication & RBAC)** — Phase 2 and Phase 2.1 backend, Alembic migrations (`0003_phase2_1_hardening`), deny-by-default RLS, private storage, and isolated PostgreSQL 17 CI integration tests are verified on branch `validate/phase2-1-postgres-ci` (leaving `main` and `v0.1.1` untouched pending manual review).
