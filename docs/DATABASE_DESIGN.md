# PramaanSetu — Database Design

## 1. Design Principles

- **Database Engine**: PostgreSQL 15+ (via Supabase PostgreSQL Session Pooler), managed with SQLAlchemy 2.0 ORM (`psycopg` 3 driver) and Alembic migrations.
- **Primary Keys**: UUID (`Uuid(as_uuid=True)`) across all domain tables to prevent enumeration attacks (`profiles.id` maps directly to Supabase Auth `auth.users.id`).
- **Deletion Safety**: `ON DELETE RESTRICT` on medical report history, institutions, patient/doctor ownership, access requests, sharing grants, and verification events so historical clinical/governance records cannot be silently cascade-deleted.
- **Zero Plaintext Secrets**: No user passwords are stored in application tables; sharing grants store `share_token_digest` (64-char SHA-256 hex digest); report versions store only wrapped DEKs, IVs, GCM auth tags, SHA-256 hashes, commitments, and private bucket paths—never raw report binaries.

## 2. Entity Relationship Diagram (16 Implemented Tables)

```mermaid
erDiagram
    profiles ||--o{ user_roles : has_roles
    profiles ||--o| patient_profiles : patient_metadata
    profiles ||--o| doctor_profiles : doctor_metadata
    institutions ||--o{ doctor_profiles : affiliates
    institutions ||--o{ institution_memberships : employs
    profiles ||--o{ institution_memberships : belongs_to
    institutions ||--o{ institution_documents : submits_kyc
    institutions ||--o{ patient_associations : associates
    profiles ||--o{ patient_associations : patient_link
    institutions ||--o{ medical_reports : issues
    profiles ||--o{ medical_reports : owns_as_patient
    medical_reports ||--o{ report_versions : contains
    report_versions ||--o{ blockchain_transactions : anchored_by
    institutions ||--o{ blockchain_transactions : issuer_tx
    profiles ||--o{ access_requests : requests_or_receives
    medical_reports ||--o{ access_requests : targets
    medical_reports ||--o{ sharing_grants : shared_via
    access_requests ||--o{ sharing_grants : produces
    medical_reports ||--o{ verification_events : verified_by
    profiles ||--o{ notifications : receives
    profiles ||--o{ audit_events : triggers
```

## 3. Implemented Tables & Constraints (Phase 2 — Revision `0002_phase2_rls_and_audit_guard`)

### 3.1 Identity & User Management
1. **`profiles`** — `id` (UUID PK, matches `auth.users.id`), `email` (UNIQUE), `full_name`, `phone`, `account_status` (`PENDING_VERIFICATION | ACTIVE | SUSPENDED | DEACTIVATED`), `email_verified_at`, `mfa_enabled`, `created_at`, `updated_at`.
2. **`user_roles`** — `id`, `user_id` -> `profiles.id` (`RESTRICT`), `role` (`PATIENT | DOCTOR | INSTITUTION_ADMIN | INSTITUTION_STAFF | SUPER_ADMIN`), `is_primary`, `status` (`ACTIVE | REVOKED`), `granted_by`, `granted_at`, `revoked_at`, timestamps. Unique constraint: `(user_id, role)`.
3. **`patient_profiles`** — `id`, `user_id` -> `profiles.id` (`UNIQUE`, `RESTRICT`), `patient_reference_code` (`UNIQUE`), `date_of_birth`, `blood_group`, `emergency_contact_name`, timestamps.
4. **`doctor_profiles`** — `id`, `user_id` -> `profiles.id` (`UNIQUE`, `RESTRICT`), `medical_registration_number`, `registering_council`, `specialization`, `affiliated_institution_id` -> `institutions.id`, `affiliated_institution_name`, `verification_status` (`UNVERIFIED | PENDING_VERIFICATION | VERIFIED | REJECTED | SUSPENDED`), `verified_by`, `verified_at`, `rejection_reason`, timestamps. Unique constraint: `(medical_registration_number, registering_council)`.

### 3.2 Healthcare Institutions
5. **`institutions`** — `id`, `name`, `institution_type` (`HOSPITAL | DIAGNOSTIC_LAB | CLINIC`), `registration_number` (`UNIQUE`), `official_email`, `official_domain`, `contact_number`, `address_summary`, `issuer_wallet_address` (`UNIQUE`, 42 chars), `approval_status` (`DRAFT | PENDING_REVIEW | APPROVED | REJECTED | SUSPENDED | REVOKED`), `onchain_authorized`, `created_by_user_id`, `reviewed_by`, `reviewed_at`, `rejection_or_suspension_reason`, timestamps.
6. **`institution_memberships`** — `id`, `institution_id` (`RESTRICT`), `user_id` (`RESTRICT`), `membership_role` (`ADMIN | ISSUER | REVIEWER`), `designation`, `status` (`PENDING | ACTIVE | REVOKED`), `invited_by`, timestamps. Unique constraint: `(institution_id, user_id)`.
7. **`institution_documents`** — `id`, `institution_id` (`RESTRICT`), `uploaded_by_user_id` (`RESTRICT`), `document_type` (`REGISTRATION_CERTIFICATE | CLINICAL_LICENSE | ACCREDITATION | AUTHORIZED_REP_ID`), `original_filename`, `mime_type`, `file_size_bytes` (`> 0`), `sha256_digest` (len 64), `storage_bucket`, `storage_object_path` (`UNIQUE`), `review_status` (`PENDING | VERIFIED | REJECTED`), `review_note`, `reviewed_by`, `reviewed_at`, timestamps.
8. **`patient_associations`** — `id`, `institution_id` (`RESTRICT`), `patient_user_id` (`RESTRICT`), `associated_by_user_id`, `association_code`, `status` (`PENDING | ACTIVE | REVOKED`), `notes`, timestamps. Unique constraint: `(institution_id, patient_user_id)`.

### 3.3 Medical Reports & Versioning
9. **`medical_reports`** — `id`, `verification_id` (`UNIQUE`, min len 8), `patient_user_id` (`RESTRICT`), `institution_id` (`RESTRICT`), `issued_by_user_id` (`RESTRICT`), `report_category`, `report_title`, `reference_number`, `report_date`, `current_version_id` -> `report_versions.id` (`SET NULL`, deferred constraint `fk_medical_reports_current_version_id`), `lifecycle_status` (`DRAFT | PENDING_ANCHOR | ACTIVE | SUPERSEDED | REVOKED`), `revoked_at`, `revocation_reason`, timestamps.
10. **`report_versions`** — `id`, `report_id` -> `medical_reports.id` (`RESTRICT`), `version_number` (`>= 1`), `supersedes_version_id` -> `report_versions.id` (`RESTRICT`), `storage_bucket`, `storage_object_path` (`UNIQUE`), `original_filename`, `mime_type`, `file_size_bytes` (`> 0`), `document_sha256` (len 64), `commitment_salt_hex` (len 64), `onchain_commitment_hex` (`UNIQUE`, len 66), `wrapped_dek_b64`, `encryption_iv_b64`, `encryption_tag_b64`, `key_version` (`>= 1`), `anchor_status` (`PENDING | SUBMITTED | CONFIRMED | FAILED`), `version_status` (`ACTIVE | SUPERSEDED | REVOKED`), `correction_note`, `created_by_user_id` (`RESTRICT`), `created_at`. Unique constraint: `(report_id, version_number)`.

### 3.4 Blockchain Foundation
11. **`blockchain_transactions`** — `id`, `tx_type`, `related_institution_id` (`RESTRICT`), `related_report_version_id` (`RESTRICT`), `blockchain_network`, `chain_id` (`> 0`), `contract_address` (len 42), `tx_hash` (`UNIQUE`, len 66), `nonce`, `status` (`QUEUED | SUBMITTED | CONFIRMED | FAILED | RETRY_SCHEDULED`), `block_number`, `gas_used`, `attempt_count` (`>= 0`), `failure_reason`, `submitted_at`, `confirmed_at`, timestamps.

### 3.5 Consent & Secure Sharing
12. **`access_requests`** — `id`, `requester_doctor_id` (`RESTRICT`), `patient_user_id` (`RESTRICT`), `report_id` (`RESTRICT`), `institution_id`, `purpose`, `requested_duration_hours` (`1..8760`), `status` (`PENDING | APPROVED | REJECTED | EXPIRED | CANCELLED`), `patient_response_note`, `responded_at`, `expires_at`, timestamps. Check: `requester_doctor_id <> patient_user_id`.
13. **`sharing_grants`** — `id`, `report_id` (`RESTRICT`), `patient_user_id` (`RESTRICT`), `grantee_user_id` (`RESTRICT`), `source_access_request_id` (`RESTRICT`), `grant_type` (`DOCTOR_CONSENT | PATIENT_SHARE_LINK`), `share_token_digest` (`UNIQUE`, len 64), `can_view`, `can_download`, `max_views` (`> 0`), `view_count` (`>= 0`), `status` (`ACTIVE | REVOKED | EXPIRED`), `valid_from`, `expires_at` (`> valid_from`), `revoked_at`, timestamps. Check: `grantee_user_id IS NOT NULL OR share_token_digest IS NOT NULL`.

### 3.6 Monitoring & Governance
14. **`verification_events`** — `id`, `report_id` (`RESTRICT`), `report_version_id` (`RESTRICT`), `verification_id_input`, `verification_method` (`ID_LOOKUP | FILE_UPLOAD | QR_SCAN`), `verdict`, `file_hash_checked` (len 64), `file_integrity_checked`, `issuer_trusted`, `verifier_actor_id`, `ip_address_hash`, `correlation_id`, `verified_at`.
15. **`notifications`** — `id`, `recipient_user_id` (`RESTRICT`), `category` (`INSTITUTION | REPORT | CONSENT | BLOCKCHAIN | SECURITY`), `title`, `body`, `resource_type`, `resource_id`, `is_read`, `read_at`, `created_at`.
16. **`audit_events`** — `id`, `actor_user_id` (`SET NULL`), `actor_role`, `action`, `resource_type`, `resource_id`, `outcome` (`SUCCESS | DENIED | FAILURE`), `correlation_id`, `ip_address_hash` (len 64), `metadata_json` (`JSONB` in PostgreSQL), `created_at`. Protected by `trg_audit_events_prevent_mutation` trigger blocking `UPDATE`/`DELETE` via application roles.

## 4. Migrations & Safe Rollback Procedures

- Applied revisions:
  - `0001_phase2_initial_schema` — creates all 16 application tables, foreign keys (including deferred `fk_medical_reports_current_version_id`), composite indexes, unique constraints, and check constraints.
  - `0002_phase2_rls_and_audit_guard` — enables deny-by-default RLS on all 16 tables + `alembic_version`, revokes direct `PUBLIC`/`anon`/`authenticated` privileges, and installs `trg_audit_events_prevent_mutation`.
- Commands (`cd backend`):
  - Apply latest: `.\.venv\Scripts\alembic.exe upgrade head`
  - Inspect state: `.\.venv\Scripts\alembic.exe current`
  - Roll back one revision safely (non-production / development recovery only): `.\.venv\Scripts\alembic.exe downgrade -1`
  - Never run destructive `downgrade base` or schema resets against production data containing medical history or audit logs.
