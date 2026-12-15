# PramaanSetu — Phase 2.2 Final Database Security Configuration Plan

**Project**: PramaanSetu (*Verify • Share • Trust in Healthcare*)  
**Phase**: Phase 2.2 — Final Database Security Configuration (Pre-Phase 3 Hardening)  
**Validation Branch**: `validate/phase2-1-postgres-ci` (leaving `main` and `v0.1.1` untouched)  
**Report Date**: 2026-12-12  
**Status**: **AWAITING MANUAL CONFIGURATION & OWNER APPROVAL CHECKPOINT**

---

## 1. Current State & Code Changes Implemented

1. **Application vs. Migration Credential Separation ([config.py](file:///c:/Users/PRANAV%20GAIKWAD/OneDrive/Desktop/PramaanSetu/backend/app/core/config.py), [env.py](file:///c:/Users/PRANAV%20GAIKWAD/OneDrive/Desktop/PramaanSetu/backend/alembic/env.py))**:
   - Runtime FastAPI (`Settings.sqlalchemy_database_url`) reads **strictly** from `DATABASE_URL` and never falls back to `MIGRATION_DATABASE_URL`.
   - Alembic (`Settings.effective_migration_database_url` and `alembic/env.py`) uses `MIGRATION_DATABASE_URL`. Outside `development`/`test`, Alembic refuses to run without an explicit `MIGRATION_DATABASE_URL`; in `development`, fallback to `DATABASE_URL` emits an explicit warning log so transition stays visible.
2. **Windows TLS Path & Verification Accuracy ([config.py](file:///c:/Users/PRANAV%20GAIKWAD/OneDrive/Desktop/PramaanSetu/backend/app/core/config.py))**:
   - `_normalize_cert_path()` normalizes Windows backslashes and strips accidental outer quotes before percent-encoding with `quote_via=quote`.
   - `configured_ssl_verification_tier` checks that the configured `sslrootcert` file actually exists on disk before reporting `tls_verified_identity (verify-full)`, returning `tls_ca_file_missing (verify-full)` otherwise.
   - Added `*.crt` and `certs/` exclusions to [.gitignore](file:///c:/Users/PRANAV%20GAIKWAD/OneDrive/Desktop/PramaanSetu/.gitignore) so downloaded CA certificates remain out of version control.
   - Updated [backend/.env.example](file:///c:/Users/PRANAV%20GAIKWAD/OneDrive/Desktop/PramaanSetu/backend/.env.example) with separated `DATABASE_URL` / `MIGRATION_DATABASE_URL` and `verify-full` templates.

---

## 2. Task 1 — Exact Supabase SQL Commands (Manual Execution via Supabase SQL Editor)

Execute the following SQL in **Supabase Dashboard -> SQL Editor** (logged in as project owner) after reviewing `0003_phase2_1_hardening` (`pramaansetu_runtime` already exists with `rolsuper=false, rolcreaterole=false, rolcreatedb=false, rolbypassrls=false`):

```sql
-- 1. Create restricted application LOGIN role inheriting pramaansetu_runtime
--    Replace <STRONG_OWNER_GENERATED_PASSWORD> with a freshly generated 24+ char random secret.
--    Note: Exclude characters like @, :, /, ?, #, % or URL-encode them when putting into DATABASE_URL.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'pramaansetu_app') THEN
        CREATE ROLE pramaansetu_app
            WITH LOGIN
            PASSWORD '<STRONG_OWNER_GENERATED_PASSWORD>'
            NOSUPERUSER
            NOCREATEDB
            NOCREATEROLE
            INHERIT
            NOREPLICATION
            NOBYPASSRLS;
    ELSE
        ALTER ROLE pramaansetu_app
            WITH LOGIN
            PASSWORD '<STRONG_OWNER_GENERATED_PASSWORD>'
            NOSUPERUSER
            NOCREATEDB
            NOCREATEROLE
            INHERIT
            NOREPLICATION
            NOBYPASSRLS;
    END IF;
END
$$;

-- 2. Bind least-privilege capability role (no schema DDL, no DELETE, no BYPASSRLS)
GRANT pramaansetu_runtime TO pramaansetu_app;

-- 3. Restrict schema search path and connection-level statement timeout
ALTER ROLE pramaansetu_app SET search_path = public;
ALTER ROLE pramaansetu_app SET statement_timeout = '15000ms';

-- 4. Verify role flags and inherited privileges (expected: f, f, f, t, f, t)
SELECT rolname, rolsuper, rolcreatedb, rolcreaterole, rolinherit, rolbypassrls, rolcanlogin
FROM pg_roles
WHERE rolname IN ('postgres', 'pramaansetu_runtime', 'pramaansetu_app')
ORDER BY rolname;
```

> **Supavisor Pooler Compatibility Note**: When connecting through Supabase Supavisor Session Pooler (`aws-0-ap-south-1.pooler.supabase.com:5432`), Supavisor expects tenant-qualified usernames (`pramaansetu_app.eqeempsgenplpjwojpta`). If Supavisor returns `Tenant or user not found` for a custom SQL-created login role on your project tier, verify custom pooler role support in **Supabase Dashboard -> Database -> Roles** or test direct IPv6 (`db.eqeempsgenplpjwojpta.supabase.co:5432`) and report back before committing the cutover.

---

## 3. Task 3 — Official Supabase Root CA Download & Local Certificate Path

Earlier TLS inspection confirmed `aws-0-ap-south-1.pooler.supabase.com:5432` presents:
- Leaf Subject: `CN=*.pooler.supabase.com,O=Supabase Inc,L=New Castle,ST=Delware,C=US`
- Issuer: `CN=Supabase Intermediate 2021 CA` (requires Supabase's Root CA; `certifi` alone rejects it)

### Dashboard Download Steps
1. Open **Supabase Dashboard** for project `eqeempsgenplpjwojpta`.
2. Navigate to **Project Settings -> Database**.
3. Scroll to **SSL Configuration** and click **Download SSL Certificate** (`prod-ca-2021.crt`).
4. Save the downloaded certificate to the **recommended gitignored local path**:
   `C:\Users\PRANAV GAIKWAD\OneDrive\Desktop\PramaanSetu\backend\certs\prod-ca-2021.crt`

---

## 4. Required Environment Variable Updates (`backend/.env` — Manual Edit Only)

Update **only locally in `backend/.env`** (never commit or share in chat):

```dotenv
# Restricted runtime connection (FastAPI API)
DATABASE_URL=postgresql+psycopg://pramaansetu_app.eqeempsgenplpjwojpta:<NEW_RUNTIME_PASSWORD>@aws-0-ap-south-1.pooler.supabase.com:5432/postgres?sslmode=verify-full

# Privileged migration connection (Alembic CLI only — keep existing postgres URI with verify-full)
MIGRATION_DATABASE_URL=postgresql+psycopg://postgres.eqeempsgenplpjwojpta:<EXISTING_OR_ROTATED_POSTGRES_PASSWORD>@aws-0-ap-south-1.pooler.supabase.com:5432/postgres?sslmode=verify-full

# Full TLS certificate identity verification
DATABASE_SSL_MODE=verify-full
DATABASE_SSL_ROOT_CERT=certs/prod-ca-2021.crt

# Rotated Supabase secret key (see Section 5 below)
SUPABASE_SECRET_KEY=<NEW_ROTATED_SB_SECRET_KEY>
```

*(Note: Keep `frontend/.env.local` limited strictly to `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` — never place `SUPABASE_SECRET_KEY` or `DATABASE_URL` in frontend env files.)*

---

## 5. Supabase Secret Key Rotation Procedure & Checklist

Because the previous Supabase secret key was shared earlier in chat, rotate it before Phase 3:

1. **Open API Keys Settings**: Go to **Supabase Dashboard -> Project Settings -> API Keys**.
2. **Create Replacement Secret Key**: Under **Secret keys**, create a new secret key (labeled e.g. `pramaansetu-backend-local-dev-v2`). Do not paste the key into chat or commit it to Git.
3. **Update Local Backend Config**: Paste the new `sb_secret_...` value into `backend/.env` as `SUPABASE_SECRET_KEY=...`.
4. **Update Any Future Server Hosts**: If any cloud backend/staging environment stores the old key, update it before revoking the old key.
5. **Revoke/Delete Old Secret Key**: Delete the previously shared `sb_secret_...` key in Supabase Dashboard. Also confirm whether legacy `service_role` JWT secret rotation is needed if legacy keys were ever generated.
6. **Verify Rotation Non-Destructively**:
   - Confirm new key inspects private bucket `medical-reports` -> HTTP `200`.
   - Confirm old key (if tested locally in memory without printing) or anonymous key fails -> HTTP `401` / `403`.
   - Confirm `git check-ignore -v backend/.env backend/certs/prod-ca-2021.crt` ignores both secrets and certs.

---

## 6. Credential Cutover & Safe Rollback Procedure

### Cutover Sequence
1. Download `prod-ca-2021.crt` into `backend/certs/prod-ca-2021.crt`.
2. Execute the Section 2 SQL in Supabase SQL Editor to create `pramaansetu_app`.
3. Rotate `SUPABASE_SECRET_KEY` per Section 5.
4. Preserve the current `postgres` connection string into `MIGRATION_DATABASE_URL` inside `backend/.env`, then set `DATABASE_URL` to `pramaansetu_app`, `DATABASE_SSL_MODE=verify-full`, and `DATABASE_SSL_ROOT_CERT=certs/prod-ca-2021.crt`.
5. Run the Verification Commands (Section 7).

### Instant Rollback Procedure (Zero Data Loss)
1. Restore `DATABASE_URL` in `backend/.env` to the `MIGRATION_DATABASE_URL` (`postgres`) string if Supavisor rejects custom role login, and temporarily set `DATABASE_SSL_MODE=require` only while troubleshooting CA path issues (do **not** remove `sslmode`).
2. Keep `pramaansetu_runtime` and RLS intact; if removing `pramaansetu_app` is needed, run `REVOKE pramaansetu_runtime FROM pramaansetu_app; DROP ROLE IF EXISTS pramaansetu_app;`.

---

## 7. Security Implications

- **Blast Radius Reduction**: With `pramaansetu_app`, compromised application queries cannot execute `DROP TABLE`, `ALTER TABLE`, `CREATE ROLE`, or bypass PostgreSQL RLS policies (`rolbypassrls = false`).
- **Deny-by-Default Continuity**: Because all 16 application tables + `alembic_version` have RLS enabled with 0 permissive policies, `pramaansetu_app` queries against domain tables fail closed (`0` rows returned on `SELECT`, RLS error on `INSERT`/`UPDATE`, privilege error on `DELETE`) until Phase 3 introduces authenticated session authorization and server-enforced policies.
- **MITM Protection**: Upgrading `sslmode=require` -> `sslmode=verify-full` + `prod-ca-2021.crt` binds client connections to both Supabase's official CA chain and `CN=*.pooler.supabase.com` hostname identity.
- **Note on `/api/v1/ready`**: `SELECT 1` requires zero table permissions and succeeds under `pramaansetu_app`.

---

## 8. Post-Configuration Verification Commands (Run After Manual Step)

Run inside `backend/` after manual configuration (no credentials printed):

```powershell
# 1. Verify .gitignore covers certs and env files
git check-ignore -v backend\.env backend\certs\prod-ca-2021.crt

# 2. Verify Alembic uses MIGRATION_DATABASE_URL independently
cd backend
.\.venv\Scripts\alembic.exe current

# 3. Verify runtime connection uses pramaansetu_app, verify-full, and deny-by-default RLS
.\.venv\Scripts\python.exe -c "from app.core.config import get_settings; from app.db import check_database_readiness; s = get_settings(); r = check_database_readiness(s); print('SEPARATE_MIG:', s.has_separate_migration_url, 'TLS_TIER:', s.configured_ssl_verification_tier, 'READY:', r)"

# 4. Run full backend test suite & linter
.\.venv\Scripts\python.exe -m ruff check app tests
.\.venv\Scripts\python.exe -m pytest -v -rs
```
