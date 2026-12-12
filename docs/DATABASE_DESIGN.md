# PramaanSetu — Database Design

## 1. Design Principles

- **Database Engine**: PostgreSQL 15+ (via Supabase PostgreSQL), managed with SQLAlchemy 2.0 ORM and Alembic migrations.
- **Primary Keys**: UUIDv4 (`uuid`) across domain tables to prevent enumeration attacks.
- **Auditability**: Soft/lifecycle status transitions instead of hard deletes on medical reports, consents, and audit logs.
- **Zero Plaintext Secrets**: Only encrypted DEKs (wrapped data encryption keys), salts, hashes, and storage object keys are stored in PostgreSQL—never raw master keys or plaintext medical files.

## 2. Entity Relationship Diagram

```mermaid
erDiagram
    users ||--o| profiles : has
    users ||--o{ institution_memberships : belongs_to
    institutions ||--o{ institution_memberships : employs
    institutions ||--o{ reports : issues
    users ||--o{ reports : owns_as_patient
    reports ||--o{ report_versions : contains
    report_versions ||--o{ blockchain_transactions : anchored_by
    users ||--o{ access_requests : requests_or_receives
    reports ||--o{ access_requests : targets
    reports ||--o{ sharing_grants : shared_via
    users ||--o{ sharing_grants : grants_or_receives
    users ||--o{ notifications : receives
    users ||--o{ audit_events : triggers
```

## 3. Core Entities & Columns

### 3.1 `users`
Mirrors authenticated identities from Supabase Auth (`auth.users.id`) with platform role state.
- `id` (UUID, PK) — matches Supabase Auth user UUID
- `email` (VARCHAR(255), UNIQUE, NOT NULL)
- `primary_role` (ENUM: `PATIENT`, `INSTITUTION_ADMIN`, `INSTITUTION_STAFF`, `DOCTOR`, `SUPER_ADMIN`)
- `account_status` (ENUM: `PENDING_VERIFICATION`, `ACTIVE`, `SUSPENDED`, `DEACTIVATED`)
- `email_verified_at` (TIMESTAMPTZ, NULL)
- `created_at`, `updated_at` (TIMESTAMPTZ, NOT NULL)

### 3.2 `profiles`
Role-specific demographic and professional profile metadata.
- `id` (UUID, PK)
- `user_id` (UUID, FK -> `users.id`, UNIQUE, NOT NULL)
- `full_name` (VARCHAR(200), NOT NULL)
- `phone` (VARCHAR(30), NULL)
- `date_of_birth` (DATE, NULL — for patients)
- `patient_reference_code` (VARCHAR(40), UNIQUE, NULL — non-PII lookup handle)
- `medical_license_number` (VARCHAR(100), NULL — for doctors)
- `specialization` (VARCHAR(120), NULL — for doctors)
- `created_at`, `updated_at` (TIMESTAMPTZ, NOT NULL)

### 3.3 `institutions`
Hospitals and diagnostic laboratories requiring administrative approval before issuance.
- `id` (UUID, PK)
- `name` (VARCHAR(255), NOT NULL)
- `institution_type` (ENUM: `HOSPITAL`, `DIAGNOSTIC_LAB`, `CLINIC`)
- `registration_number` (VARCHAR(120), UNIQUE, NOT NULL)
- `official_email` (VARCHAR(255), NOT NULL)
- `official_domain` (VARCHAR(255), NULL)
- `address_summary` (TEXT, NOT NULL)
- `issuer_wallet_address` (VARCHAR(42), UNIQUE, NULL)
- `approval_status` (ENUM: `DRAFT`, `PENDING_REVIEW`, `APPROVED`, `REJECTED`, `SUSPENDED`, `REVOKED`)
- `onchain_authorized` (BOOLEAN, NOT NULL, DEFAULT FALSE)
- `reviewed_by` (UUID, FK -> `users.id`, NULL)
- `reviewed_at` (TIMESTAMPTZ, NULL)
- `rejection_or_suspension_reason` (TEXT, NULL)
- `created_at`, `updated_at` (TIMESTAMPTZ, NOT NULL)

### 3.4 `institution_memberships`
Links institutional users (`INSTITUTION_ADMIN`, `INSTITUTION_STAFF`) to an `institutions` record.
- `id` (UUID, PK)
- `institution_id` (UUID, FK -> `institutions.id`, NOT NULL)
- `user_id` (UUID, FK -> `users.id`, NOT NULL)
- `membership_role` (ENUM: `ADMIN`, `ISSUER`, `REVIEWER`)
- `status` (ENUM: `PENDING`, `ACTIVE`, `REVOKED`)
- `invited_by` (UUID, FK -> `users.id`, NULL)
- `created_at`, `updated_at` (TIMESTAMPTZ, NOT NULL)
- Unique constraint: `(institution_id, user_id)`

### 3.5 `reports`
Logical medical report header representing a patient's report across versions.
- `id` (UUID, PK)
- `verification_id` (VARCHAR(36), UNIQUE, NOT NULL — public non-PII QR/verification identifier)
- `patient_user_id` (UUID, FK -> `users.id`, NOT NULL)
- `institution_id` (UUID, FK -> `institutions.id`, NOT NULL)
- `issued_by_user_id` (UUID, FK -> `users.id`, NOT NULL)
- `report_category` (VARCHAR(80), NOT NULL — e.g., `PATHOLOGY`, `RADIOLOGY`, `DISCHARGE_SUMMARY`)
- `report_title` (VARCHAR(255), NOT NULL)
- `report_date` (DATE, NOT NULL)
- `current_version_id` (UUID, FK -> `report_versions.id`, NULL)
- `lifecycle_status` (ENUM: `DRAFT`, `PENDING_ANCHOR`, `ACTIVE`, `SUPERSEDED`, `REVOKED`)
- `revoked_at` (TIMESTAMPTZ, NULL)
- `revocation_reason` (TEXT, NULL)
- `created_at`, `updated_at` (TIMESTAMPTZ, NOT NULL)

### 3.6 `report_versions`
Immutable version records storing cryptographic fingerprints and private encrypted storage references.
- `id` (UUID, PK)
- `report_id` (UUID, FK -> `reports.id`, NOT NULL)
- `version_number` (INTEGER, NOT NULL)
- `supersedes_version_id` (UUID, FK -> `report_versions.id`, NULL)
- `storage_bucket` (VARCHAR(120), NOT NULL)
- `storage_object_path` (TEXT, UNIQUE, NOT NULL)
- `mime_type` (VARCHAR(120), NOT NULL)
- `file_size_bytes` (BIGINT, NOT NULL)
- `document_sha256` (CHAR(64), NOT NULL)
- `commitment_salt_hex` (CHAR(64), NOT NULL)
- `onchain_commitment_hex` (CHAR(66), UNIQUE, NOT NULL — `0x`-prefixed 32-byte commitment)
- `wrapped_dek_b64` (TEXT, NOT NULL — AES-256-GCM DEK wrapped by KEK)
- `encryption_iv_b64` (TEXT, NOT NULL)
- `encryption_tag_b64` (TEXT, NOT NULL)
- `anchor_status` (ENUM: `PENDING`, `SUBMITTED`, `CONFIRMED`, `FAILED`)
- `version_status` (ENUM: `ACTIVE`, `SUPERSEDED`, `REVOKED`)
- `correction_note` (TEXT, NULL)
- `created_by_user_id` (UUID, FK -> `users.id`, NOT NULL)
- `created_at` (TIMESTAMPTZ, NOT NULL)
- Unique constraint: `(report_id, version_number)`

### 3.7 `blockchain_transactions`
Full audit and retry state for every smart contract state transition.
- `id` (UUID, PK)
- `tx_type` (ENUM: `AUTHORIZE_ISSUER`, `REVOKE_ISSUER`, `ANCHOR_REPORT`, `SUPERSEDE_REPORT`, `REVOKE_REPORT`)
- `related_institution_id` (UUID, FK -> `institutions.id`, NULL)
- `related_report_version_id` (UUID, FK -> `report_versions.id`, NULL)
- `chain_id` (INTEGER, NOT NULL)
- `contract_address` (VARCHAR(42), NOT NULL)
- `tx_hash` (CHAR(66), UNIQUE, NULL)
- `nonce` (BIGINT, NULL)
- `block_number` (BIGINT, NULL)
- `gas_used` (BIGINT, NULL)
- `status` (ENUM: `QUEUED`, `SUBMITTED`, `CONFIRMED`, `FAILED`, `RETRY_SCHEDULED`)
- `attempt_count` (INTEGER, NOT NULL, DEFAULT 0)
- `last_error` (TEXT, NULL)
- `submitted_at`, `confirmed_at`, `created_at`, `updated_at` (TIMESTAMPTZ)

### 3.8 `access_requests`
Doctor-initiated requests seeking patient permission to inspect reports.
- `id` (UUID, PK)
- `requester_doctor_id` (UUID, FK -> `users.id`, NOT NULL)
- `patient_user_id` (UUID, FK -> `users.id`, NOT NULL)
- `report_id` (UUID, FK -> `reports.id`, NULL — NULL implies scoped patient consent request if permitted)
- `purpose` (TEXT, NOT NULL)
- `requested_duration_hours` (INTEGER, NOT NULL)
- `status` (ENUM: `PENDING`, `APPROVED`, `REJECTED`, `EXPIRED`, `CANCELLED`)
- `patient_response_note` (TEXT, NULL)
- `responded_at` (TIMESTAMPTZ, NULL)
- `expires_at` (TIMESTAMPTZ, NOT NULL)
- `created_at`, `updated_at` (TIMESTAMPTZ, NOT NULL)

### 3.9 `sharing_grants`
Active, time-bounded, revocable permissions granting access to specific reports.
- `id` (UUID, PK)
- `report_id` (UUID, FK -> `reports.id`, NOT NULL)
- `patient_user_id` (UUID, FK -> `users.id`, NOT NULL)
- `grantee_user_id` (UUID, FK -> `users.id`, NULL — NULL when shared via token/PIN-protected link)
- `source_access_request_id` (UUID, FK -> `access_requests.id`, NULL)
- `grant_type` (ENUM: `DOCTOR_CONSENT`, `PATIENT_SHARE_LINK`)
- `share_token_hash` (CHAR(64), UNIQUE, NULL)
- `can_download` (BOOLEAN, NOT NULL, DEFAULT TRUE)
- `max_views` (INTEGER, NULL)
- `view_count` (INTEGER, NOT NULL, DEFAULT 0)
- `status` (ENUM: `ACTIVE`, `REVOKED`, `EXPIRED`)
- `valid_from` (TIMESTAMPTZ, NOT NULL)
- `expires_at` (TIMESTAMPTZ, NOT NULL)
- `revoked_at` (TIMESTAMPTZ, NULL)
- `created_at` (TIMESTAMPTZ, NOT NULL)

### 3.10 `notifications`
User-facing event notifications across dashboards.
- `id` (UUID, PK)
- `recipient_user_id` (UUID, FK -> `users.id`, NOT NULL)
- `category` (ENUM: `INSTITUTION`, `REPORT`, `CONSENT`, `BLOCKCHAIN`, `SECURITY`)
- `title` (VARCHAR(180), NOT NULL)
- `body` (TEXT, NOT NULL)
- `resource_type` (VARCHAR(60), NULL)
- `resource_id` (UUID, NULL)
- `is_read` (BOOLEAN, NOT NULL, DEFAULT FALSE)
- `read_at` (TIMESTAMPTZ, NULL)
- `created_at` (TIMESTAMPTZ, NOT NULL)

### 3.11 `audit_events`
Append-only security and compliance audit trail.
- `id` (UUID, PK)
- `actor_user_id` (UUID, FK -> `users.id`, NULL — NULL for anonymous public verifier events)
- `actor_role` (VARCHAR(40), NOT NULL)
- `action` (VARCHAR(100), NOT NULL — e.g., `REPORT_ISSUED`, `REPORT_VIEWED`, `CONSENT_REVOKED`, `VERIFY_ATTEMPT`)
- `resource_type` (VARCHAR(60), NOT NULL)
- `resource_id` (VARCHAR(100), NOT NULL)
- `outcome` (ENUM: `SUCCESS`, `DENIED`, `FAILURE`)
- `correlation_id` (VARCHAR(64), NOT NULL)
- `ip_address_hash` (CHAR(64), NULL)
- `metadata_json` (JSONB, NOT NULL, DEFAULT `{}`)
- `created_at` (TIMESTAMPTZ, NOT NULL)

## 4. State Lifecycles

### 4.1 Institution Approval States
`DRAFT` -> `PENDING_REVIEW` -> `APPROVED` (on-chain authorized) -> `SUSPENDED` / `REVOKED` (on-chain deauthorized).

### 4.2 Report Lifecycle States
`DRAFT` -> `PENDING_ANCHOR` -> `ACTIVE` -> (`SUPERSEDED` when corrected by newer version | `REVOKED` when invalidated by issuer/admin).

### 4.3 Consent / Sharing States
- Access Request: `PENDING` -> `APPROVED` (creates `sharing_grants` row) | `REJECTED` | `EXPIRED` | `CANCELLED`.
- Sharing Grant: `ACTIVE` -> `REVOKED` (immediate invalidation) | `EXPIRED` (time or `view_count >= max_views`).
