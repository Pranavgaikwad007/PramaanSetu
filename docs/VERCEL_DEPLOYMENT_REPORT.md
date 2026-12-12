# PramaanSetu — Vercel Frontend Deployment Report

**Project**: PramaanSetu (*Verify • Share • Trust in Healthcare*)  
**Official Production Frontend URL**: `https://pramaansetu-frontend.vercel.app/`  
**Repository**: `https://github.com/Pranavgaikwad007/PramaanSetu.git`  
**Target Branch**: `main` (Verified Commit: `550b67a1fdcd1cfdff08b052101ec65019b31a2b`)  
**Report Date**: 2026-12-12  

---

## 1. Deployment Readiness Summary

**Status: DEPLOYED & LIVE SMOKE TESTED ON VERCEL (`https://pramaansetu-frontend.vercel.app/`).**

The `frontend/` Vite + React 19 + TypeScript application is configured for production deployment on Vercel:
- SPA routing rewrites are configured in `frontend/vercel.json` so direct route navigation and browser refreshes across all public, auth, verification, and portal routes resolve cleanly to `/index.html`.
- Production builds reject unset or `localhost` / `127.0.0.1` backend URLs via `resolveApiBaseUrl` (`src/services/apiClient.ts`) so deployed clients never attempt requests to `localhost:8000` and instead surface clear backend integration-pending states.
- Development-only portal previews (`/dev/portals`, `IS_DEV_FIXTURE_MODE`) are disabled in production builds, and all protected portal routes (`/patient/*`, `/institution/*`, `/doctor/*`, `/admin/*`) are wrapped in `ProtectedPortalRoute` (`src/components/layout/ProtectedPortalRoute.tsx`), rendering `Authentication Required` before any fixture service runs.
- Zero database credentials, Supabase secret keys (`sb_secret_*`), or service-role keys exist in `frontend/` or in the compiled `frontend/dist/` bundle.

---

## 2. Exact Vercel Configuration

Configure the Vercel project from the monorepo with:
- **Root Directory**: `frontend`
- **Framework Preset**: `Vite`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Install Command**: `npm install`

### `frontend/vercel.json`
```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "vite",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "rewrites": [
    {
      "source": "/((?!assets/|brand/|favicon\\.png).*)",
      "destination": "/index.html"
    }
  ],
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "X-Frame-Options", "value": "DENY" },
        { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" }
      ]
    }
  ]
}
```

---

## 3. Required Public Environment Variables (Vercel Project Settings)

Only public `VITE_*` variables should be added in Vercel. **Never** add `DATABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, or private signing keys to Vercel frontend environment variables.

| Variable | Recommended Value / Source | Required Now? |
| --- | --- | --- |
| `VITE_APP_NAME` | `PramaanSetu` | Optional (defaults cleanly) |
| `VITE_SUPABASE_URL` | `https://eqeempsgenplpjwojpta.supabase.co` | Recommended |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase `sb_publishable_...` public key | Recommended |
| `VITE_API_BASE_URL` | Leave unset until backend deploys (Phases 2–10); never set to `localhost` in production | Optional (unset triggers integration-pending state) |
| `VITE_CHAIN_ID` | `11155111` (Sepolia) once Phase 5 deploys; omit or `31337` for local dev | Optional |
| `VITE_CONTRACT_ADDRESS` | Set after Phase 5 contract deployment | Optional |

---

## 4. Build, Test, and Production Preview Results

All automated checks passed after final code changes:

| Check | Command | Result | Details |
| --- | --- | --- | --- |
| Prettier Format Check | `npm.cmd --prefix frontend run format:check` | **PASS** | `All matched files use Prettier code style!` |
| TypeScript Strict Check | `npm.cmd --prefix frontend run typecheck` | **PASS** | `tsc -b --noEmit` exited `0` |
| ESLint | `npm.cmd --prefix frontend run lint` | **PASS** | `0` errors, `0` warnings |
| Vitest Suite | `npm.cmd --prefix frontend run test` | **PASS** | `3` files, `22` tests passed (including `resolveApiBaseUrl` production localhost guard) |
| Vite Production Build | `npm.cmd --prefix frontend run build` | **PASS** | `2115` modules transformed, emitted to `frontend/dist/` in `4.79s` |
| Bundle Secret Scan | `Select-String` on `frontend/dist/assets/*.js` | **PASS** | Zero `sb_secret_`, `service_role`, `pooler.supabase.com`, or `DATABASE_URL` matches |
| Local Production Preview (`vite preview` @ `:4173`) | Browser inspection across `/`, `/get-started`, `/patient/login`, `/verify`, `/dev/portals`, `/patient/dashboard`, `/institution/dashboard`, `/doctor/dashboard`, `/admin/dashboard` | **PASS** | Static brand assets (`pramaansetu-logo-full.png`, `pramaansetu-mark.png`, `favicon.png`) returned HTTP 200; 0 requests to `localhost:8000`; `/dev/portals` rendered `Route Unavailable`; all 4 portal routes rendered `Authentication Required` with 0 console errors |

---

## 5. GitHub Synchronization & CI / Auto-Deploy Status

- Local environment files (`backend/.env` and `frontend/.env.local`) verified ignored by `.gitignore` via `git check-ignore -v`.
- Tracked and untracked repository files scanned with zero leaked secrets or credentials.
- Committed and pushed cleanly to `https://github.com/Pranavgaikwad007/PramaanSetu.git` (`main` branch, commit `550b67a1fdcd1cfdff08b052101ec65019b31a2b`) without force pushing.
- **GitHub Actions CI**: `PramaanSetu CI` passed (`status: completed`, `conclusion: success`) on both `742f186` and `550b67a`.
- **Vercel Production Branch Tracking**: Manually confirmed in Vercel Project Settings as `main` (unauthenticated GitHub `/deployments` API returns `[]` because Vercel manages Git deployment triggers internally).

---

## 6. Live Production Smoke Test Results (`https://pramaansetu-frontend.vercel.app/`)

Executed live browser verification at desktop (`1440x900`) and mobile (`390x844`):
- **Console & Network Health**: `0` console errors, `0` failed network requests, and `0` requests targeting `localhost` or `127.0.0.1`.
- **Landing Page & Branding (`/`)**: HTTP `200 OK`; `/brand/pramaansetu-mark.png` and `/brand/pramaansetu-logo-full.png` returned `200 OK` and rendered cleanly; `Trusted Healthcare` glass panel and all 8 service cards rendered with `0` horizontal overflow on desktop (`1424.8px <= 1440px`) and mobile (`375.2px <= 390px`).
- **Public Navigation**: Clicked `/how-it-works`, `/for-patients`, `/for-providers`, `/verify`, `/get-started`, `/sign-in`, `/about`, `/privacy`, `/terms`, and `/contact` — all loaded cleanly.
- **Role Login Pages**: `/patient/login`, `/doctor/login`, `/institution/login`, and `/admin/login` returned `200 OK`; submitting `/patient/login` surfaced the Phase 3 integration-pending notice with `0` network requests to `localhost`.
- **Direct Navigation & Browser Reload**: Direct `goto` + `reload()` on `/verify/PS-DEMO-2026-001` and `/institution/register` returned `200 OK` (Vercel SPA rewrite verified). `/verify` displayed `Live Verification Service Unavailable` without faking verification.
- **Protected Dashboards & Dev Preview Guard**: `/patient/dashboard`, `/institution/dashboard`, `/doctor/dashboard`, and `/admin/dashboard` all rendered `Authentication Required`; `/dev/portals` rendered `Route Unavailable`.

---

## 7. Downstream Production Integration Targets (Phases 2–10)

When deploying the backend and enabling live Supabase Auth in Phases 2–10, configure:
- **Backend `CORS_ORIGINS`**: Include `https://pramaansetu-frontend.vercel.app` (e.g., `["http://localhost:5173","https://pramaansetu-frontend.vercel.app"]`).
- **Supabase Auth Site URL & Redirect URLs**:
  - Site URL: `https://pramaansetu-frontend.vercel.app`
  - Redirect URLs: `https://pramaansetu-frontend.vercel.app/auth/verify-email`, `https://pramaansetu-frontend.vercel.app/auth/reset-password`
- **Public Verification & Sharing Origins**:
  - QR Verification URLs: `https://pramaansetu-frontend.vercel.app/verify/<verification_id>`
  - Consent Share Links: `https://pramaansetu-frontend.vercel.app/share/<token>`

---

## 8. Remaining Limitations (Pending Phases 2–10)

- **Backend API Not Yet Deployed**: FastAPI database models (Phase 2), Supabase Auth & RBAC (Phase 3), encrypted report storage (Phase 4), blockchain registry anchoring (Phase 5), live public verification (Phase 6), and consent sharing (Phase 7) are not yet deployed. Deployed frontend flows cleanly report integration-pending states without faking authentication or verification.
- **No Database Migrations Run**: Database schema initialization remains intentionally deferred to Phase 2.
- **Vercel Production Branch Confirmed**: Production branch tracking is manually confirmed as `main` (`https://pramaansetu-frontend.vercel.app/`).
