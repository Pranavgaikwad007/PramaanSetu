# PramaanSetu — Product Requirements Document (PRD)

## 1. Identity & Vision

- **Project Name**: PramaanSetu (*Pramaan* = proof/evidence, *Setu* = bridge)
- **Tagline**: *Verify • Share • Trust in Healthcare*
- **Problem Statement**: Blockchain-Based Medical Report Verification and Sharing System.
- **Mission**: Bridge healthcare institutions, patients, clinicians, and independent verifiers with cryptographic proof of report integrity and issuer authenticity—while keeping confidential clinical data strictly off public ledgers and under patient consent.

## 2. Scope & Non-Negotiable Principles

1. **No Sensitive Data on Public Blockchain**: Patient names, national/medical IDs, contact details, diagnoses, and raw files are never written on-chain. Only privacy-preserving cryptographic commitments, non-identifying verification IDs, issuer authorization states, and lifecycle status codes are anchored on-chain.
2. **Authentic Verification Only**: Every verification result reflects real SHA-256 hash comparison against stored encrypted reports and real on-chain commitment/issuer queries—never mocked or simulated passes.
3. **Clear Boundary on Clinical Accuracy**: PramaanSetu cryptographically proves **document integrity** (the file has not been altered since anchoring) and **issuer authenticity** (the anchoring institution was authorized at issuance). It does **not** certify or evaluate clinical diagnosis or medical accuracy.
4. **Institutional Gating**: Hospitals and diagnostic laboratories must pass administrative verification and institutional approval before receiving on-chain/off-chain issuance privileges.
5. **Consent-First Access**: Patients hold sovereignty over their reports; doctors and external recipients must obtain explicit, scoped, time-bound, and revocable consent before viewing private medical documents.
6. **Regulatory Posture**: Designed with privacy-by-design and healthcare data protection principles (least privilege, encryption at rest/in transit, auditability), without claiming formal HIPAA/DISHA/GDPR certification prior to independent compliance assessment.

## 3. Target User Personas & Roles

| Role | Primary Responsibilities | Key Constraints |
| --- | --- | --- |
| **Patient** | View personal reports, inspect verification status, approve/reject doctor access requests, create/revoke time-limited sharing grants, generate QR verification links, review audit logs | Cannot issue institutional reports; controls sharing of own records |
| **Hospital / Diagnostic Lab (Institution Admin & Staff)** | Complete institution onboarding & KYC, issue encrypted medical reports, anchor report commitments on-chain, issue corrected/superseding versions, revoke erroneous reports | Cannot issue reports until `APPROVED` by Super Admin and authorized on-chain |
| **Doctor** | Request access to patient reports, inspect authorized reports within consent window, review version history | Must hold active, unexpired, unrevoked patient consent for every private report view |
| **Public Verifier** | Upload a document or scan/enter a verification ID / QR code to check authenticity, integrity, issuer identity, and revocation/supersession status | Zero access to confidential patient PII or unshared report contents |
| **Super Administrator** | Review & approve/suspend/revoke healthcare institutions, monitor blockchain transaction health, inspect system audit trails & platform analytics | Cannot silently forge clinical reports or bypass audit logging |

## 4. Functional Requirements

### 4.1 Authentication & Account Lifecycle
- Email/password registration via Supabase Auth with mandatory email verification.
- Password recovery and secure session refresh.
- Server-side JWT verification and RBAC enforcement on all protected API endpoints.
- Multi-institution membership support (`institution_memberships`) allowing verified staff roles under an approved institution.

### 4.2 Institution Onboarding & Governance
- Institutions submit registration details (legal name, license/accreditation identifier, facility type, domain, wallet/signer address).
- Super Admin reviews evidence and transitions institution status (`PENDING_REVIEW` -> `APPROVED` / `REJECTED` / `SUSPENDED` / `REVOKED`).
- On approval, the institution's designated issuer address is registered in the smart contract registry.

### 4.3 Medical Report Issuance, Versioning & Lifecycle
- Authorized institution staff upload PDF/imaging/structured report artifacts.
- Backend computes canonical SHA-256 document hash, generates a privacy-preserving salt and salted commitment (`keccak256` / `sha256` commitment), encrypts the report with AES-256-GCM using envelope encryption, and stores ciphertext in private Supabase Storage.
- Backend submits and monitors the blockchain anchoring transaction (persisting `tx_hash`, `block_number`, `status`, retries).
- Supports report corrections via explicit version chains (`report_versions`, `supersedes_version_id`) and explicit revocation with reason codes.

### 4.4 Public & Assisted Verification Engine
- **Verification by ID / QR**: Confirms on-chain commitment existence, issuer authorization status at issuance and currently, report lifecycle state (`ACTIVE`, `SUPERSEDED`, `REVOKED`), and timestamp—without exposing patient identity or clinical content.
- **File Integrity Verification**: Verifier uploads a candidate file; backend hashes it in memory (never persisting unshared uploads) and compares against the anchored commitment to detect exact matches vs. tampered/modified files.
- **Clear Verdict Taxonomy**: `VERIFIED_AUTHENTIC`, `MODIFIED_OR_TAMPERED`, `REVOKED_BY_ISSUER`, `SUPERSEDED_BY_NEW_VERSION`, `ISSUER_NOT_AUTHORIZED`, `PENDING_ANCHOR`, `NOT_FOUND`.

### 4.5 Consent-Driven Sharing & Doctor Access
- Doctors can initiate scoped access requests (`report` or `patient_record` scope, purpose, requested duration).
- Patients approve or reject requests, or proactively generate time-limited sharing grants (`sharing_grants`) with optional view caps and one-click revocation.
- Every view/download via a sharing grant validates expiration, revocation status, and permissions server-side, logging an immutable audit event.

### 4.6 Notifications, Monitoring & Audit
- In-app notifications for institution approvals, new report issuance, access requests, grant approvals/revocations, and blockchain confirmation/failure alerts.
- Append-only audit events (`audit_events`) capturing actor, role, action, target resource, outcome, request metadata, and correlation ID.
- Blockchain transaction monitor tracking `PENDING`, `CONFIRMED`, `FAILED`, and `RETRYING` anchors.

## 5. Non-Functional Requirements

- **Security**: Strict server-side RBAC, AES-256-GCM encryption at rest, TLS in transit, zero hardcoded keys, signed short-lived access flows, rate limiting on public verification endpoints.
- **Reliability**: Idempotent blockchain submission queue with exponential backoff retries and reconciliation against RPC receipts.
- **Usability & Accessibility**: Responsive desktop/tablet/mobile UI following PramaanSetu design system, clear verification badges, WCAG AA contrast, zero crypto jargon for patients/verifiers.
- **Observability**: Structured JSON logs, correlation IDs, health/readiness endpoints, OpenAPI schema.
