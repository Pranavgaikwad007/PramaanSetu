# PramaanSetu — User Workflows

## 1. Institution Onboarding & Approval Flow

1. Hospital/Lab representative registers an account, verifies email, and submits institutional details (registration number, facility type, official domain, issuer wallet address).
2. Institution enters `PENDING_REVIEW` state; issuance endpoints reject any upload attempts (`403 INSTITUTION_NOT_APPROVED`).
3. Super Administrator inspects credentials and clicks **Approve**.
4. Backend updates `approval_status = APPROVED` and submits `authorizeIssuer()` to the smart contract.
5. Once confirmed (`onchain_authorized = true`), the institution receives an in-app notification and unlocks report issuance.

## 2. Medical Report Issuance & Blockchain Anchoring Flow

1. Authorized hospital staff selects a registered patient (by verified email or patient reference code), attaches the medical report file, and submits metadata.
2. Backend validates file type/size, computes `SHA-256`, generates salt + commitment, encrypts bytes with AES-256-GCM, and uploads ciphertext to private Supabase Storage.
3. Backend persists `reports` (`verification_id`) and `report_versions` (`anchor_status = PENDING`), and queues `anchorReport()` on-chain.
4. Once the blockchain receipt confirms, `anchor_status` becomes `CONFIRMED`, QR verification becomes active, and the patient is notified.

## 3. Report Correction (Supersession) & Revocation Flow

- **Correction**: Hospital uploads a corrected file under the existing report -> backend creates `version_number + 1`, anchors `supersedeReport()` on-chain, marks prior version `SUPERSEDED`, and notifies the patient and any active grantees.
- **Revocation**: Hospital or Super Admin revokes an erroneous/compromised report with a mandatory reason -> backend marks report `REVOKED` and submits `revokeReport()` on-chain. All verifiers immediately see `REVOKED_BY_ISSUER`.

## 4. Public Document Verification Flow (Zero-PII)

1. Verifier (employer, insurer, pharmacy, another clinic, or citizen) scans a report's QR code or opens `/verify` and enters `verification_id`.
2. Backend queries PostgreSQL + smart contract and displays:
   - Verification verdict (`VERIFIED_AUTHENTIC`, `REVOKED_BY_ISSUER`, `SUPERSEDED_BY_NEW_VERSION`, `PENDING_ANCHOR`, etc.)
   - Issuing institution name & authorization status
   - Issuance timestamp, version number, and blockchain transaction reference
   - Explicit notice that cryptographic verification confirms integrity & issuer authenticity, not clinical accuracy
   - **Zero patient PII or clinical content**
3. Optionally, verifier uploads the PDF/image file they received. Backend hashes it in memory and compares against the anchored commitment:
   - Exact match -> **Original Document Intact**
   - 1-byte or metadata alteration -> **Modified / Tampered Document Detected**

## 5. Doctor Access Request & Patient Consent Flow

1. Doctor searches/references a patient report ID or requests access via patient handle, specifying clinical purpose and duration (e.g., 24 hours, 7 days).
2. Patient receives a notification and reviews the request in their Consent Center.
3. Patient chooses **Approve** (creates time-limited `sharing_grants` record) or **Reject**.
4. Doctor views/downloads the decrypted report within the active window; every access increments `view_count` and logs an `audit_events` entry.
5. Patient can click **Revoke Access** at any time; the next doctor request immediately returns `403 CONSENT_REVOKED`.
