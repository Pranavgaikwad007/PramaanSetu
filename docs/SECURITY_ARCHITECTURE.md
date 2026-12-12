# PramaanSetu — Security Architecture

## 1. Threat Model & Security Goals

PramaanSetu handles sensitive healthcare records and trust anchors. Threats addressed include:
- Unauthorized access to patient reports (broken object-level authorization / BOLA)
- Exposure of PII/PHI on public blockchains or public cloud storage
- Document tampering or forged medical reports from unverified clinics
- Compromise of encryption keys or storage credentials
- Replay, expired-grant abuse, and brute-force guessing of verification/share links

## 2. Cryptographic & Storage Architecture

### 2.1 Envelope Encryption (AES-256-GCM)
Every uploaded medical report is encrypted before touching Supabase Storage:
1. Backend generates a unique 256-bit **Data Encryption Key (DEK)** per `report_version` using `os.urandom(32)`.
2. Report bytes are encrypted using **AES-256-GCM** with a unique 96-bit IV/nonce (`os.urandom(12)`) and Additional Authenticated Data (`AAD`) binding `report_id`, `version_number`, and `institution_id`.
3. The DEK is encrypted (wrapped) with a **Key Encryption Key (KEK)** sourced from environment / external KMS (`DOCUMENT_MASTER_KEY_ID` / `DOCUMENT_ENVELOPE_KEY_B64`)—never hardcoded in source code or stored in Git.
4. Only the ciphertext object is stored in the **private** Supabase Storage bucket (`medical-reports-private`). Wrapped DEKs, IVs, and GCM authentication tags are stored in PostgreSQL (`report_versions`).

### 2.2 Document Integrity & Privacy-Preserving Hashing
- SHA-256 hash computed over raw report bytes prior to encryption.
- Combined with a 256-bit random salt and domain identifiers to produce the on-chain commitment (`keccak256`).
- Public verifiers uploading a document have the file hashed **strictly in memory** (size-limited and MIME-validated) and immediately discarded after comparison.

## 3. Key Management Policy

- **Development**: Keys loaded via `.env` (excluded via `.gitignore`), generated locally per developer machine.
- **Production**: KEKs must live in cloud secrets/KMS (e.g., AWS KMS, GCP KMS, or managed secret vault) with key rotation support (`key_version` metadata in future migration).
- **Blockchain Signer Keys**: Issuer/relayer private keys stored strictly server-side in secret manager; never shipped to `frontend/` or committed to Git.

## 4. Authentication & Server-Side Authorization

1. **Identity**: Supabase Auth handles registration, bcrypt/Argon2 credential hashing, email verification, and password recovery.
2. **Backend Enforcement**: FastAPI validates Supabase JWT signature, expiration, and audience on every request, then loads authoritative user role and `account_status` from PostgreSQL.
3. **Object-Level Authorization Matrix**:
   - **Patient**: Accesses only `reports.patient_user_id == current_user.id`.
   - **Institution Staff**: Accesses reports where `reports.institution_id` matches an `ACTIVE` `institution_memberships` record AND `institution.approval_status == 'APPROVED'`.
   - **Doctor**: Accesses a report **only** if an `ACTIVE`, unrevoked, unexpired `sharing_grants` record exists for `(report_id, current_user.id)`.
   - **Public Verifier**: Accesses only non-PII verification metadata (`/verify/{verification_id}`).
   - **Super Admin**: Manages institution approvals, transaction retries, and audit/analytics views; private clinical report decryption remains restricted unless explicitly authorized.

## 5. Secure Coding, Input Validation & Audit Logging

- Strict file upload validation: maximum size limit, allowlisted MIME types (`application/pdf`, `image/png`, `image/jpeg`), magic-byte sniffing, sanitized filenames.
- Rate limiting on login, verification endpoints, and share-token resolution to mitigate enumeration.
- Append-only `audit_events` capture every report issuance, download, verification attempt, consent grant/revocation, and failed authorization (`DENIED`) with correlation IDs and hashed client IP.
