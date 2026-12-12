# PramaanSetu — API Specification

> Base URL (local): `http://localhost:8000/api/v1`  
> Authentication: Bearer JWT issued by Supabase Auth and verified server-side on every protected endpoint (Phase 3). Until Phase 3 lands, all protected routes fail closed with HTTP `401 UNAUTHENTICATED` (`AUTHENTICATION_REQUIRED`).

## 1. Implemented Infrastructure Endpoints (Phase 2)

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Lightweight root process liveness probe (`status`, `service`, `version`) |
| `GET` | `/api/v1/health` | Public | Versioned liveness & service metadata check (`status`, `service`, `version`, `environment`, `timestamp`) |
| `GET` | `/api/v1/ready` | Public | Live PostgreSQL readiness check executing `SELECT 1` (`200` when ready with latency & TLS classification; `503` without leaking credentials/DSNs when unavailable) |

## 2. Fail-Closed Endpoint Foundations (Phase 2 Contracts, Logic Phases 3–8)

### 2.1 Authentication & Profiles (`/auth`, `/users`, `/patients`, `/doctors`)
| Method | Path | Phase 2 Behavior | Planned Role Access (Phase 3) |
| --- | --- | --- | --- |
| `GET` | `/api/v1/auth/session` | `401 AUTHENTICATION_REQUIRED` | Any authenticated |
| `POST` | `/api/v1/auth/role-onboarding` | `401 AUTHENTICATION_REQUIRED` | Authenticated |
| `GET` | `/api/v1/users/me` | `401 AUTHENTICATION_REQUIRED` | Any authenticated |
| `PATCH` | `/api/v1/users/me/profile` | `401 AUTHENTICATION_REQUIRED` | Any authenticated |
| `GET` | `/api/v1/patients/me` | `401 AUTHENTICATION_REQUIRED` | `PATIENT` |
| `GET` | `/api/v1/doctors/me` | `401 AUTHENTICATION_REQUIRED` | `DOCTOR` |

### 2.2 Institutions & Governance (`/institutions`, `/admin`, `/blockchain`, `/audit`)
| Method | Path | Phase 2 Behavior | Planned Role Access (Phases 3–8) |
| --- | --- | --- | --- |
| `POST` | `/api/v1/institutions` | `401 AUTHENTICATION_REQUIRED` | `INSTITUTION_ADMIN` |
| `GET` | `/api/v1/institutions/me` | `401 AUTHENTICATION_REQUIRED` | `INSTITUTION_*` |
| `GET` | `/api/v1/institutions/me/members` | `401 AUTHENTICATION_REQUIRED` | `INSTITUTION_ADMIN` |
| `GET` | `/api/v1/admin/institutions` | `401 AUTHENTICATION_REQUIRED` | `SUPER_ADMIN` |
| `POST` | `/api/v1/admin/institutions/{institution_id}/approve` | `401 AUTHENTICATION_REQUIRED` | `SUPER_ADMIN` |
| `POST` | `/api/v1/admin/institutions/{institution_id}/reject` | `401 AUTHENTICATION_REQUIRED` | `SUPER_ADMIN` |
| `POST` | `/api/v1/admin/institutions/{institution_id}/revoke` | `401 AUTHENTICATION_REQUIRED` | `SUPER_ADMIN` |
| `GET` | `/api/v1/admin/analytics` | `401 AUTHENTICATION_REQUIRED` | `SUPER_ADMIN` |
| `GET` | `/api/v1/blockchain/transactions` | `401 AUTHENTICATION_REQUIRED` | `SUPER_ADMIN`, `INSTITUTION_ADMIN` |
| `POST` | `/api/v1/blockchain/transactions/{tx_id}/retry` | `401 AUTHENTICATION_REQUIRED` | `SUPER_ADMIN` |
| `GET` | `/api/v1/audit/events` | `401 AUTHENTICATION_REQUIRED` | `PATIENT` (own), `SUPER_ADMIN` (global) |

### 2.3 Medical Reports & Versions (`/reports`)
| Method | Path | Phase 2 Behavior | Planned Role Access (Phases 3–5) |
| --- | --- | --- | --- |
| `GET` | `/api/v1/reports` | `401 AUTHENTICATION_REQUIRED` | `PATIENT`, `INSTITUTION_*`, `DOCTOR` |
| `POST` | `/api/v1/reports` | `401 AUTHENTICATION_REQUIRED` | Approved `INSTITUTION_*` |
| `GET` | `/api/v1/reports/{report_id}` | `401 AUTHENTICATION_REQUIRED` | Owner / Issuer / Consented Doctor |
| `GET` | `/api/v1/reports/{report_id}/versions` | `401 AUTHENTICATION_REQUIRED` | Owner / Issuer / Consented Doctor |
| `POST` | `/api/v1/reports/{report_id}/versions` | `401 AUTHENTICATION_REQUIRED` | Approved `INSTITUTION_*` |
| `POST` | `/api/v1/reports/{report_id}/revoke` | `401 AUTHENTICATION_REQUIRED` | Approved `INSTITUTION_*`, `SUPER_ADMIN` |

### 2.4 Public Verification & Consent Sharing (`/verify`, `/access-requests`, `/shares`, `/notifications`)
| Method | Path | Phase 2 Behavior | Planned Behavior (Phases 5–8) |
| --- | --- | --- | --- |
| `GET` | `/api/v1/verify/{verification_id}` | `501 VERIFICATION_ENGINE_PENDING` | Public non-PII verification (Phases 5–6) |
| `POST` | `/api/v1/verify/{verification_id}/file` | `501 VERIFICATION_ENGINE_PENDING` | In-memory file SHA-256 verification (Phases 5–6) |
| `POST` / `GET` | `/api/v1/access-requests` | `401 AUTHENTICATION_REQUIRED` | Doctor request / patient listing (Phase 7) |
| `POST` | `/api/v1/access-requests/{request_id}/approve` | `401 AUTHENTICATION_REQUIRED` | Patient approve & grant minting (Phase 7) |
| `POST` | `/api/v1/access-requests/{request_id}/reject` | `401 AUTHENTICATION_REQUIRED` | Patient reject (Phase 7) |
| `POST` / `GET` | `/api/v1/shares` | `401 AUTHENTICATION_REQUIRED` | Direct sharing grants (Phase 7) |
| `POST` | `/api/v1/shares/{grant_id}/revoke` | `401 AUTHENTICATION_REQUIRED` | Immediate revocation (Phase 7) |
| `GET` | `/api/v1/shares/token/{token}` | `501 SHARING_LINKS_NOT_ENABLED` | Disabled until Phase 7 consent enforcement |
| `GET` | `/api/v1/notifications` | `401 AUTHENTICATION_REQUIRED` | Recipient notifications (Phase 8) |
| `PATCH` | `/api/v1/notifications/{notification_id}/read` | `401 AUTHENTICATION_REQUIRED` | Recipient read acknowledgement (Phase 8) |

## 3. Standard Error Envelope & Correlation IDs

All responses include `X-Correlation-ID`. Non-2xx error responses omit stack traces, SQL queries, and internal credentials, returning:

```json
{
  "error": {
    "code": "AUTHENTICATION_REQUIRED",
    "message": "Authentication is required. Server-side Supabase JWT verification is scheduled for Phase 3.",
    "correlation_id": "req_01J...",
    "details": {}
  }
}
```
