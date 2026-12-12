# PramaanSetu — API Specification (Planned Contract)

> Base URL (local): `http://localhost:8000/api/v1`  
> Authentication: Bearer JWT issued by Supabase Auth and verified server-side on every protected endpoint.

## 1. Phase 0 Implemented Endpoint

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/health` | Public | Liveness & service metadata check (`status`, `service`, `version`, `environment`, `timestamp`) |

## 2. Planned Endpoints (Phases 2–8)

### 2.1 Authentication & Profile (`/auth`, `/users`)
| Method | Path | Roles | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/users/me` | Any authenticated | Return authenticated user, role, profile, and institution membership |
| `PATCH` | `/api/v1/users/me/profile` | Any authenticated | Update user profile fields |
| `POST` | `/api/v1/auth/role-onboarding` | Authenticated | Complete initial role profile setup |

### 2.2 Institutions & Governance (`/institutions`, `/admin/institutions`)
| Method | Path | Roles | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/v1/institutions` | `INSTITUTION_ADMIN` | Submit hospital/lab onboarding application |
| `GET` | `/api/v1/institutions/me` | `INSTITUTION_*` | View current institution profile & approval status |
| `POST` | `/api/v1/institutions/me/members` | `INSTITUTION_ADMIN` | Invite/manage institutional issuer staff |
| `GET` | `/api/v1/admin/institutions` | `SUPER_ADMIN` | List institutions filterable by `approval_status` |
| `POST` | `/api/v1/admin/institutions/{id}/approve` | `SUPER_ADMIN` | Approve institution & queue on-chain issuer authorization |
| `POST` | `/api/v1/admin/institutions/{id}/reject` | `SUPER_ADMIN` | Reject application with mandatory reason |
| `POST` | `/api/v1/admin/institutions/{id}/revoke` | `SUPER_ADMIN` | Suspend/revoke institution & queue on-chain deauthorization |

### 2.3 Medical Reports (`/reports`)
| Method | Path | Roles | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/v1/reports` | Approved `INSTITUTION_*` | Upload report file, encrypt (AES-256-GCM), compute SHA-256 + commitment, queue blockchain anchor |
| `GET` | `/api/v1/reports` | `PATIENT`, `INSTITUTION_*`, `DOCTOR` | List reports owned by patient, issued by institution, or actively shared with doctor |
| `GET` | `/api/v1/reports/{id}` | Owner / Issuer / Consented Doctor | Retrieve report metadata, versions, and anchor status |
| `GET` | `/api/v1/reports/{id}/download` | Owner / Issuer / Consented Doctor | Server-side decrypt & stream file after RBAC + consent verification; writes audit event |
| `POST` | `/api/v1/reports/{id}/versions` | Approved `INSTITUTION_*` | Issue corrected/superseding report version & anchor supersession on-chain |
| `POST` | `/api/v1/reports/{id}/revoke` | Approved `INSTITUTION_*`, `SUPER_ADMIN` | Revoke report with reason & submit on-chain revocation |
| `GET` | `/api/v1/reports/{id}/qr` | Patient / Issuer | Generate verification QR payload containing non-PII `verification_id` |

### 2.4 Public Verification Engine (`/verify`)
| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/verify/{verification_id}` | Public (rate-limited) | Verify report existence, lifecycle state, on-chain commitment, and issuer authenticity (zero PII returned) |
| `POST` | `/api/v1/verify/{verification_id}/file` | Public (rate-limited) | Accept uploaded candidate file, hash in-memory, compare against committed digest, return integrity + issuer verdict |

### 2.5 Access Requests & Consent Sharing (`/access-requests`, `/shares`)
| Method | Path | Roles | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/v1/access-requests` | `DOCTOR` | Request time-limited access to a patient report |
| `GET` | `/api/v1/access-requests` | `DOCTOR`, `PATIENT` | List sent (doctor) or received (patient) requests |
| `POST` | `/api/v1/access-requests/{id}/approve` | `PATIENT` | Approve request and mint active `sharing_grants` entry |
| `POST` | `/api/v1/access-requests/{id}/reject` | `PATIENT` | Reject request with optional note |
| `POST` | `/api/v1/shares` | `PATIENT` | Create direct time-limited sharing grant / token link |
| `GET` | `/api/v1/shares` | `PATIENT` | List active, expired, and revoked sharing grants |
| `POST` | `/api/v1/shares/{id}/revoke` | `PATIENT` | Immediately revoke an active sharing grant |
| `GET` | `/api/v1/shares/token/{token}` | Token Holder | Access shared report within expiration & view cap constraints |

### 2.6 Notifications, Blockchain Monitoring & Audit (`/notifications`, `/blockchain`, `/audit`, `/admin`)
| Method | Path | Roles | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/notifications` | Any authenticated | List user notifications |
| `PATCH` | `/api/v1/notifications/{id}/read` | Recipient | Mark notification read |
| `GET` | `/api/v1/blockchain/transactions` | `SUPER_ADMIN`, `INSTITUTION_ADMIN` | Monitor queued/confirmed/failed blockchain transactions |
| `POST` | `/api/v1/blockchain/transactions/{id}/retry` | `SUPER_ADMIN` | Retry failed blockchain transaction safely |
| `GET` | `/api/v1/audit/events` | `PATIENT` (own reports), `SUPER_ADMIN` (global) | Inspect immutable audit trail |
| `GET` | `/api/v1/admin/analytics` | `SUPER_ADMIN` | Platform counts, issuance volume, verification stats, tx success metrics |

## 3. Standard Error Envelope

All non-2xx API responses follow a consistent structured envelope:

```json
{
  "error": {
    "code": "CONSENT_EXPIRED",
    "message": "The sharing grant for this medical report has expired or been revoked.",
    "correlation_id": "req_01J..."
  }
}
```
