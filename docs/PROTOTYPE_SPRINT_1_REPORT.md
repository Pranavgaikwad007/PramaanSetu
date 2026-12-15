# PramaanSetu — Urgent Functional Prototype Sprint 1 Report

**Date:** 2026-12-15  
**Git Branch:** `validate/phase2-1-postgres-ci` (base commit `d0154a7`, `main` & `v0.1.1` preserved untouched)  
**Target Stack:** React 19 + TypeScript + Vite + TanStack Query + FastAPI + SQLAlchemy 2.0 + Alembic + Supabase Auth & PostgreSQL (`https://eqeempsgenplpjwojpta.supabase.co`)

---

## 1. Implemented Functionality

### Task 1 — Separate Administration Login & Private Provisioning
- Added a clearly visible **Admin Login** CTA button linking to `/admin/login` in both the desktop top navigation bar and the mobile navigation drawer (`frontend/src/components/layout/PublicLayout.tsx`).
- Kept only three public registration portals on `/get-started` and `/sign-in` (`Patient`, `Doctor`, `Hospital & Diagnostic Laboratory`); zero public administrator registration exists.
- Built `backend/scripts/provision_admin.py` to privately provision one `SUPER_ADMIN` account (`admin@pramaansetu.com`) in Supabase Auth + PostgreSQL without hardcoding any password in code.
- Enforced server-side `SUPER_ADMIN` verification (`AdminUser` FastAPI dependency via `require_roles(UserRoleType.SUPER_ADMIN)` and `expected_portal="admin"` guard on `POST /api/v1/auth/login`). Non-admin users attempting admin login or admin API access are rejected with `403` and logged to `audit_events`.

### Task 2 — Real Authentication for All Portals
- Integrated `POST /api/v1/auth/register/patient`, `POST /api/v1/auth/register/doctor`, `POST /api/v1/auth/register/institution`, `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `POST /api/v1/auth/forgot-password`, and `GET /api/v1/auth/session` with Supabase Auth Admin & token endpoints (`backend/app/integrations/supabase/auth.py`).
- Implemented real asymmetric **ES256 JWKS** JWT signature validation (`PyJWT[crypto]` fetching `/auth/v1/.well-known/jwks.json`, plus optional `HS256` fallback) in `backend/app/core/security.py`, combined with authoritative PostgreSQL lookups across `profiles`, `user_roles`, `patient_profiles`, `doctor_profiles`, `institutions`, and `institution_memberships`.
- Implemented compensating auth user cleanup (`admin_delete_auth_user`) if PostgreSQL profile persistence fails during registration.
- Doctors start in `PENDING_VERIFICATION` and institutions start in `PENDING_REVIEW`; both can access their own onboarding status dashboards without gaining patient report access or issuance privileges.
- Connected frontend session persistence, silent 401 refresh, role-based server redirection, profile editing (`PATCH /api/v1/users/me/profile`), and logout (`frontend/src/app/AuthContext.tsx`, `frontend/src/services/authService.ts`, `frontend/src/services/apiClient.ts`, `frontend/src/components/layout/ProtectedPortalRoute.tsx`).

### Task 3 — Live Administration Dashboard
- Replaced mock/fixture views in `frontend/src/pages/admin/AdminPages.tsx` with real PostgreSQL queries (`GET /api/v1/admin/stats`, `/patients`, `/doctors`, `/institutions`, `/institutions/{id}/overview`, `/reports/metadata`, `/report-requests`, `/report-access-events`, and `/audit/events`).
- Displays real zero counts when empty and explicit `ErrorState` banners on request failure.
- Added functional approvals/rejections for both Healthcare Institutions and Doctors, an Institution Scope Drilldown selector, search/status filtering, manual refresh, and 5-second TanStack Query auto-synchronization.
- Administrators view non-clinical report metadata and aggregate counts without unrestricted access to clinical report files.

### Tasks 4, 5, 6 & 7 — Patient, Doctor, Institution Portals & Report Requests
- Added Alembic migration `0004_sprint1_requests_access` creating `report_requests` (with PostgreSQL check constraint `status <> 'FULFILLED' OR linked_report_id IS NOT NULL`) and append-only `report_access_events`, with deny-by-default RLS and least-privilege `pramaansetu_runtime` grants applied to live Supabase PostgreSQL.
- **Patient Portal (`PatientPages.tsx`, `PatientLiveViews.tsx`, `PatientRequestReportPage.tsx`):** Personalized greeting + patient reference code, `0` reports for new patients, **Request Report** form populated strictly from approved institutions (`GET /api/v1/institutions/approved`), live Report Request History, and truthful Sprint 2 empty states for Sharing & Doctor Access Requests.
- **Doctor Portal (`DoctorPages.tsx`):** Displays real clinician credentials, live `verification_status` badge (`PENDING_VERIFICATION` / `VERIFIED` / `REJECTED`), restricted access notice while pending, and `0` authorized reports until verified + granted patient consent.
- **Institution Portal (`InstitutionPages.tsx`, `InstitutionLiveViews.tsx`, `InstitutionRequestsPage.tsx`):** Displays real institution name & `approval_status`, associated patients (`POST /api/v1/institutions/me/patients/{id}/associate`), and strictly institution-scoped incoming report requests (`GET /api/v1/institutions/me/report-requests`) with `PROCESSING` / `REJECTED` management and backend/DB enforcement blocking `FULFILLED` without a real linked report.

### Task 8 & 9 — Live Synchronization & Deployment Readiness
- Configured TanStack Query 5-second auto-refetch and cross-query invalidation across Admin, Institution, and Patient portals.
- Added `backend/Procfile` and `render.yaml` for Render backend deployment while preserving `DATABASE_URL` / `MIGRATION_DATABASE_URL` separation and explicit CORS (`http://localhost:5173`, `http://127.0.0.1:5173` in dev/test, and `https://pramaansetu-frontend.vercel.app`).

---

## 2. Database Migrations Applied
- `0004_sprint1_requests_access` (`backend/alembic/versions/0004_sprint1_report_requests_and_access_events.py`):
  - Applied to live Supabase PostgreSQL (`0004_sprint1_requests_access (head)`).
  - Verified upgrade/downgrade cycle cleanly on SQLite (`tests/test_migrations.py`).

---

## 3. Files Created or Modified (Sprint 1)
- **Backend:**
  - `backend/requirements.txt`, `backend/Procfile`, `render.yaml`
  - `backend/alembic/versions/0004_sprint1_report_requests_and_access_events.py`
  - `backend/app/core/config.py`, `backend/app/core/security.py`, `backend/app/api/dependencies.py`
  - `backend/app/models/enums.py`, `backend/app/models/reports.py`, `backend/app/models/__init__.py`
  - `backend/app/integrations/supabase/auth.py`
  - `backend/app/schemas/sprint1.py`
  - `backend/app/services/audit_service.py`, `backend/app/services/auth_service.py`, `backend/app/services/portal_queries.py`
  - `backend/app/api/v1/endpoints/{auth,users,patients,doctors,institutions,admin,audit,reports,notifications}.py`
  - `backend/scripts/provision_admin.py`
  - `backend/tests/test_models_and_constraints.py`, `backend/tests/test_sprint1_auth_and_portals.py`
- **Frontend:**
  - `frontend/src/App.tsx`, `frontend/src/app/AuthContext.tsx`, `frontend/src/app/useAuth.ts`
  - `frontend/src/types/api.ts`, `frontend/src/services/{apiClient,authService,portalApi}.ts`
  - `frontend/src/components/layout/{PublicLayout,ProtectedPortalRoute,DashboardLayout,portalNav}.tsx`
  - `frontend/src/components/shared/PortalCommonPages.tsx`, `frontend/src/components/ui/Badge.tsx`
  - `frontend/src/pages/auth/{RoleAuthComponents,RoleAuthPages}.tsx`
  - `frontend/src/pages/patient/{PatientPages,PatientLiveViews,PatientRequestReportPage}.tsx`
  - `frontend/src/pages/institution/{InstitutionPages,InstitutionLiveViews,InstitutionRequestsPage}.tsx`
  - `frontend/src/pages/doctor/DoctorPages.tsx`, `frontend/src/pages/admin/AdminPages.tsx`
  - `frontend/src/test/{phase1_1,sprint1}.test.tsx`

*(Uncommitted Phase 2.2 edits from prior checkpoint were preserved intact.)*

---

## 4. Verification & Test Results
- **Backend Ruff Lint (`ruff check app tests`):** `All checks passed!` (0 errors).
- **Backend Pytest (`pytest -v`):** **35 passed, 0 failed, 3 skipped** (`test_postgres_integration.py` executes in GitHub Actions PostgreSQL 17 CI). Includes ES256 JWKS signature verification, RBAC denial, cross-institution isolation, and `FULFILLED` constraint enforcement (`tests/test_sprint1_auth_and_portals.py`).
- **Frontend Checks (`prettier --check`, `tsc -b --noEmit`, `eslint .`, `vitest run`, `vite build`):**
  - Prettier: clean.
  - TypeScript: 0 errors.
  - ESLint: 0 errors, 0 warnings.
  - Vitest: **5 test files passed, 29 tests passed**.
  - Vite production build: built cleanly in `4.71s`.
- **Live End-to-End API Acceptance Test (live Uvicorn + live Supabase Auth + live Supabase PostgreSQL):**
  - Verified `/api/v1/ready`, admin baseline all zeros, patient/hospital/doctor registration & login, non-admin 403 block on `/admin/*`, hospital approval, approved-only institution directory, patient report request creation, strict cross-institution isolation, request `PROCESSING` status sync back to patient, live admin count deltas, and logout.
  - All 5 ephemeral E2E auth/profile records cleaned up after verification (`REMAINING_AUTH_USERS: 0`).
- **Live Browser Acceptance Test (Desktop `1440x900` & Mobile `390x844` on Vite + live FastAPI):**
  - Verified visible **Admin Login** button in desktop header and mobile drawer, 3-portal `/get-started`, unauthenticated `/admin/dashboard` block (`Authentication Required`), `/admin/login`, live patient registration (`E2E Browser Patient`), personalized `/patient/dashboard` (`0` reports, `0` requests, no Dev Preview banner), `/patient/request-report` responsive layout on desktop and `390x844` mobile with zero horizontal overflow, and post-logout dashboard access block.
  - Cleaned up synthetic browser test user afterward (`REMAINING_AUTH_USERS: 0`, `profiles/report_requests/audit_events = 0 / 0 / 0`).

---

## 5. Exact Manual Steps Required Before Tomorrow's Demonstration
1. **Provision the Private Administrator Account (`admin@pramaansetu.com`):**
   ```powershell
   cd backend
   .venv\Scripts\python.exe scripts\provision_admin.py --email admin@pramaansetu.com --name "PramaanSetu Administrator"
   ```
   Enter a strong password (`>= 10` characters) when prompted. Do **not** commit or store this password in files.
2. **Rotate Exposed Credentials & Deploy Backend (Required Before Public Production Use):**
   - Rotate the previously exposed `SUPABASE_SECRET_KEY` in the Supabase Dashboard (**Project Settings -> API Keys**), then update `backend/.env` and your hosting environment variables.
   - Complete the Phase 2.2 restricted `pramaansetu_runtime` login setup and `verify-full` TLS certificate configuration before deploying the backend to Render/Railway (`render.yaml` / `backend/Procfile` ready).
   - Once backend is deployed to HTTPS (e.g., `https://pramaansetu-api.onrender.com`), set `VITE_API_BASE_URL` on Vercel Frontend and trigger a Vercel redeploy so `https://pramaansetu-frontend.vercel.app/` reaches the live API (it currently remains a static Vercel frontend preview until backend hosting is deployed).

---

## 6. Remaining Limitations & Blockers
- Encrypted report file upload/issuance, doctor consent sharing (`sharing_grants`), smart-contract blockchain anchoring, and public report verification remain deferred to **Sprint 2** per Sprint 1 scope.
- Report requests cannot be transitioned to `FULFILLED` until Sprint 2 adds report file upload so an actual `MedicalReport` exists to link.
- Production Vercel site (`https://pramaansetu-frontend.vercel.app/`) does not yet connect to a hosted backend until Step 2 above (backend deployment + `VITE_API_BASE_URL`) is completed by the owner.
