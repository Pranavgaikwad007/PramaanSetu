# PramaanSetu — Phase 1.1 Completion Report

**Project**: PramaanSetu (*Verify • Share • Trust in Healthcare*)  
**Phase**: Phase 1.1 — Separate User Portals and Authentication Experience  
**Report Date**: 2026-12-12  

---

## 1. Executive Summary

Phase 1.1 refines the Phase 1 frontend so that Patients, Doctors, Hospitals/Diagnostic Laboratories, and Super Administrators have clearly separated portal selection, registration, recovery, pending-verification, and sign-in experiences—while preserving the existing visual identity, original logo, landing page, public verifier, and all four role dashboards.

All user-facing role-switching controls and browser-storage role overrides have been removed from authenticated dashboards and public pages. Development portal previewing is strictly isolated to `/dev/portals` in development builds (`import.meta.env.DEV`) and disabled in production builds.

---

## 2. Changes Implemented

- **Portal Selection Flow**: Added `/get-started` and `/sign-in` (`src/pages/public/PortalSelectionPages.tsx`) with three responsive cards (Patient Portal, Doctor Portal, Hospital & Diagnostic Laboratory Portal), a separate Public Verification Portal card (`/verify`), and zero public Super Administrator registration/onboarding options.
- **Role-Specific Auth Routes & Shared Components**: Built reusable two-column desktop / single-column mobile auth layouts (`RoleAuthLayout`, `RoleLoginForm`, `RoleForgotPasswordForm`, `PasswordInputField` in `src/pages/auth/RoleAuthComponents.tsx`) and implemented separate flows for Patient, Doctor, Institution, and Administrator in `src/pages/auth/RoleAuthPages.tsx`.
- **Doctor Credential Verification & Pending State**: Implemented doctor registration capturing medical registration number, registering medical council/authority, specialization, and optional affiliated institution, leading to `/doctor/pending-verification` (explicitly stating email verification alone does not verify clinician status or grant patient report access).
- **Institution 5-Step Onboarding**: Implemented 5-step onboarding at `/institution/register` (1. Institution Info, 2. Authorized Representative, 3. Supporting Registration Certificate & Licensing Document Uploads, 4. Account Credentials & Summary Review, 5. Pending Administrator Approval) plus `/institution/pending-approval`.
- **Restricted Administrator Login**: Implemented `/admin/login` with mandatory Authenticator MFA input, zero self-registration links, and explicit security notice stating server-side enforcement will run in Phase 3.
- **Centralized Auth Service Contract**: Added `src/services/authService.ts` defining typed Phase 3 integration boundaries for Supabase Auth + FastAPI RBAC (`register`, `login`, `verifyEmail`, `requestPasswordRecovery`, `resetPassword`, `getSession`, `logout`, `getVerifiedUserProfile`, `getServerAuthorizedRole`, `getInstitutionApprovalStatus`, `getDoctorVerificationStatus`, `verifyAdminMfa`).
- **Role-Switching Removal & Dev Preview Isolation**: Removed interactive role-switching controls and `sessionStorage` role state from `DashboardLayout` and `DevPreviewContext`; removed dev preview links from `PublicLayout` footer and login screens; added dedicated dev-only `/dev/portals` (`src/pages/dev/DevPortalsPage.tsx`).
- **ESLint Cleanliness & UI Polish**: Split non-component exports (`buttonVariants`, `useToast`, `useDevPreview`, `PORTAL_NAV`/`getPortalNavItems`) into dedicated TypeScript modules, resolving all 4 prior `react-refresh/only-export-components` warnings. Polished `RoleAuthLayout` badge spacing and added an explicit chevron + right padding to `<Select>` in `FormControls.tsx`.

---

## 3. Updated Authentication & Portal Route Inventory

### Portal Selection & Development Preview
- `/get-started` — Public role selection for onboarding (`GetStartedPage`)
- `/sign-in` — Public role selection for returning users (`SignInSelectorPage`)
- `/dev/portals` — Development-only portal preview directory (`DevPortalsPage`; blocked in production builds)

### Separate Role Authentication Routes (Outside `DashboardLayout`)
- **Patient**: `/patient/login`, `/patient/register`, `/patient/forgot-password`
- **Doctor**: `/doctor/login`, `/doctor/register`, `/doctor/forgot-password`, `/doctor/pending-verification`
- **Institution**: `/institution/login`, `/institution/register`, `/institution/forgot-password`, `/institution/pending-approval`
- **Administrator**: `/admin/login`

### Shared Auth Callbacks & Compatibility Redirects
- `/auth/verify-email` (`VerifyEmailPage`), `/auth/reset-password` (`ResetPasswordPage`)
- Redirects (`<Navigate replace />`): `/auth/login` -> `/sign-in`, `/auth/register` -> `/get-started`, `/auth/select-role` -> `/get-started`, `/auth/forgot-password` -> `/patient/forgot-password`, `/auth/institution-onboarding` -> `/institution/register`, `/auth/pending-approval` -> `/institution/pending-approval`.

### Independent Role Dashboards (Preserved)
- `/patient/*`, `/institution/*`, `/doctor/*`, `/admin/*` (with `DashboardLayout` deriving the dev fixture profile strictly from the portal prop, with zero role-switching controls).

---

## 4. Portal Selection & Separate Auth Workflows

1. Clicking **Get Started** in the navbar, mobile menu, or hero navigates to `/get-started`, where users choose Patient, Doctor, or Hospital & Diagnostic Laboratory onboarding (or jump to `/verify`).
2. Clicking **Sign In** navigates to `/sign-in`, directing returning users to `/patient/login`, `/doctor/login`, or `/institution/login`.
3. Submitting any login or registration form invokes `authService` (which cleanly surfaces Phase 3 integration-pending status without fabricating sessions or tokens).
4. Administrators access `/admin/login` directly without any public registration option.

---

## 5. Development Preview Isolation & Security Decisions

- **No Role-Switching Controls**: Users cannot switch authorization roles via a dropdown, URL parameter, or `sessionStorage`.
- **Single Auth Architecture**: `authService` models one unified Supabase Auth + FastAPI RBAC backend; selecting a role on `/get-started` or `/sign-in` is strictly a navigation choice, never proof of authorization.
- **No Auto-Verification**: Doctor registration ends at `/doctor/pending-verification` and institution onboarding ends at Step 5 / `/institution/pending-approval` without marking either entity verified.
- **Production Build Guard**: Both `DashboardLayout` and `DevPortalsPage` enforce `IS_DEV_FIXTURE_MODE` (`import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEV_PREVIEW !== "false"`), preventing preview access in production builds.

---

## 6. Actual Test Results (Post-Final Edit)

| Check | Command | Result | Details |
| --- | --- | --- | --- |
| Prettier Format Check | `npm.cmd --prefix frontend run format:check` | **PASS** | `All matched files use Prettier code style!` |
| TypeScript Strict Check | `npm.cmd --prefix frontend run typecheck` | **PASS** | `tsc -b --noEmit` exited `0` |
| ESLint | `npm.cmd --prefix frontend run lint` | **PASS** | `0` errors, `0` warnings |
| Vitest Suite | `npm.cmd --prefix frontend run test` | **PASS** | `3` test files, `21 passed` (`phase1_1.test.tsx`: 8; `App.test.tsx`: 1; `phase1.test.tsx`: 12) |

---

## 7. Production Build Results

- `npm.cmd --prefix frontend run build` (`tsc -b && vite build`): **PASS** (`2114 modules transformed`, emitted code-split bundles to `frontend/dist/` in `5.55s`).

---

## 8. Browser Inspection Results & Screenshots

Inspected live on `http://localhost:5173/` at desktop (`1440x900`) and mobile (`390x844`):
- **Console Errors**: `0` console errors across all inspected routes.
- **Horizontal Overflow**: `0` overflow across all desktop (`1424.8px–1440px <= 1440px`) and mobile (`375.2px <= 390px`) routes checked.
- **Verified Behaviors**:
  - `/` header/footer links route to `/get-started` and `/sign-in`, with zero dev preview links in footer.
  - `/get-started` and `/sign-in` render 3 responsive portal cards and `/verify` link, with zero Admin options.
  - `/patient/login`, `/doctor/register`, `/institution/register`, and `/admin/login` render two-column layouts on desktop, single-column stacks on mobile, working password visibility toggles, MFA input on `/admin/login`, and 5-step onboarding on `/institution/register`.
  - `/dev/portals` renders all 4 isolated workspace preview links; `/patient/dashboard` and `/patient/shared` confirm zero role-switching controls in the dashboard shell.
- **Post-Inspection Polish Applied**: Adjusted `RoleAuthLayout` logo wrapper margin (`mb-5`) so the role badge sits cleanly below the full logo, and enhanced `<Select>` (`FormControls.tsx`) with `appearance-none pr-9` + Lucide `ChevronDown` icon so long option text truncates cleanly with a visible dropdown chevron. Re-verified with Prettier, TypeScript, ESLint, Vitest, and Vite build after edits.
- **Saved Screenshot Paths**:
  - Desktop `/get-started`, `/sign-in`, `/patient/login`, `/doctor/register`: `C:\Users\PRANAV GAIKWAD\.gemini\antigravity\brain\d3c80e1b-1950-4d27-a09c-f8fbf0a020a5\browser_sandbox\screenshots\step_15_shot_1.png` – `step_15_shot_4.png`
  - Desktop `/institution/register`, `/admin/login`, `/dev/portals`: `step_20_shot_1.png` – `step_20_shot_3.png` (same directory)
  - Desktop `/patient/shared`: `step_25_shot_1.png` (same directory)
  - Mobile `/get-started`, `/patient/login` (`390x844`): `step_27_shot_1.png`, `step_27_shot_2.png` (same directory)
  - Host evidence final frame: `C:\Users\PRANAV GAIKWAD\.gemini\antigravity\brain\70964cfa-e825-4a6f-8e58-960b5eb4ba8e\browser_evidence\d3c80e1b-1950-4d27-a09c-f8fbf0a020a5\final_step_27.png`

---

## 9. Remaining Backend Authentication Dependencies (Phase 3)

- Live Supabase Auth registration, email verification token callback, password recovery dispatch, and session refresh
- Server-side JWT verification and PostgreSQL RBAC role resolution (`users`, `profiles`, `institutions`, `institution_memberships`)
- Administrative approval state enforcement for hospitals/labs and professional verification state enforcement for doctors
- Mandatory MFA challenge verification for Super Administrators

---

## 10. Phase 2 Readiness

**Status: READY FOR PHASE 2 (Backend and Database).**  
Role-separated authentication UX, portal selection, institutional multi-step onboarding, strict dev-preview isolation, and `authService` integration boundaries are complete and verified.
