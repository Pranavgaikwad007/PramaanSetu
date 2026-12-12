# PramaanSetu — Security Architecture

## 1. Threat Model & Security Goals

PramaanSetu handles sensitive healthcare records and trust anchors. Threats addressed include:
- Unauthorized access to patient reports (broken object-level authorization / BOLA)
- Exposure of PII/PHI on public blockchains, PostgREST endpoints, or public cloud storage
- Document tampering or forged medical reports from unverified clinics
- Compromise of encryption keys, database credentials, or storage tokens
- Replay, expired-grant abuse, and brute-force guessing of verification/share links

## 2. Database & Transport Security (Phase 2 Implemented)

### 2.1 TLS Transport vs. Verified Server Identity
- Remote PostgreSQL URIs (`DATABASE_URL` and `MIGRATION_DATABASE_URL`) are normalized to `postgresql+psycopg://` with `sslmode=require` by default.
- Verified with `psycopg`: client connections to the Supabase Supavisor Session Pooler (`port 5432`) establish active TLS transport (`conn.pgconn.ssl_in_use == True`).
- **Important Security Distinction**: `sslmode=require` provides **encrypted transport** against passive network eavesdropping, whereas cryptographic **server certificate identity verification** requires `sslmode=verify-full` paired with a pinned CA bundle (`DATABASE_SSL_ROOT_CERT` / `sslrootcert`). Furthermore, `pg_stat_ssl` inside Supavisor sessions reports `false` for the internal VPC hop behind Supavisor while client-to-Supavisor transport uses TLS.

### 2.2 Deny-by-Default Row Level Security & Database Roles
- Migration `0002_phase2_rls_and_audit_guard` enables PostgreSQL Row Level Security (`ENABLE ROW LEVEL SECURITY`) on all 16 domain tables and `alembic_version`, with **zero permissive RLS policies**, and revokes direct table privileges from `PUBLIC`, `anon`, and `authenticated`.
- Live PostgREST verification confirmed that requests authenticated with the Supabase publishable key fail closed with HTTP `401` (`SQLSTATE 42501`).
- **Database Role Privilege Boundary**: On Supabase PostgreSQL, `postgres` and `service_role` carry `rolbypassrls = true` (`BYPASSRLS`), whereas `anon` and `authenticated` have `rolbypassrls = false`. Therefore, privileged backend database connections are **never** treated as an authorization control; FastAPI server-side RBAC, JWT verification (Phase 3), and consent validation (Phase 7) act as the single enforcement boundary, and all protected API routes fail closed (`401`) until Phase 3 lands.
- **Audit Events Protection**: Trigger `trg_audit_events_prevent_mutation` rejects `UPDATE` and `DELETE` on `public.audit_events` for application writes. Note honestly that database superusers / table owners retain DDL privilege to disable triggers or bypass RLS, so administrative DB credentials must remain strictly guarded.

## 3. Private Storage Security (Phase 2 Implemented)

- Provisioned and verified private buckets:
  - `medical-reports` (`public = false`, `file_size_limit = 15728640`, allowed MIME types: `application/octet-stream`, `application/pdf`, `image/png`, `image/jpeg`).
  - `institution-verification` (`public = false`, `file_size_limit = 10485760`, allowed MIME types: `application/pdf`, `image/png`, `image/jpeg`).
- `storage.objects` has RLS enabled with zero public/anonymous policies; anonymous listing returns `[]`, public GET requests fail (`400`), and anonymous PDF uploads fail (`403` RLS violation).
- Deterministic private object naming:
  - Encrypted reports: `institutions/{institution_id}/reports/{report_id}/v{version_number}/{object_id}.enc`
  - Institution KYC docs: `institutions/{institution_id}/verification/{document_type}/{object_id}.{ext}`

## 4. Cryptographic, Key Management & Authorization Foundations (Phases 3–8)

### 4.1 Envelope Encryption (Phase 4)
- Unique 256-bit DEK per `report_version` (`os.urandom(32)`), AES-256-GCM encryption with unique 96-bit IV and AAD binding `(report_id, version_number, institution_id)`, and KEK wrapping sourced from KMS / `DOCUMENT_ENVELOPE_KEY_B64`.
- Plaintext sharing link tokens are never stored in PostgreSQL; `sharing_grants.share_token_digest` stores only 64-character SHA-256 hex digests.

### 4.2 Structured Logging & Error Safety
- `CorrelationIdMiddleware` attaches `X-Correlation-ID` to every response and redacts PostgreSQL credentials, Bearer tokens, Supabase keys, and JWTs from structured JSON logs.
- Exception handlers return standardized `{"error": {"code", "message", "correlation_id"}}` envelopes without leaking stack traces, SQL statements, or connection strings.
