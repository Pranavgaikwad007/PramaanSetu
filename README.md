# PramaanSetu

**Verify • Share • Trust in Healthcare**

PramaanSetu is a blockchain-backed medical report verification and consent-driven sharing platform. It enables verified hospitals and diagnostic laboratories to issue encrypted medical reports anchored by privacy-preserving cryptographic commitments, patients to manage and share records through explicit time-bound consent, doctors to access authorized reports, and independent verifiers to verify document integrity and issuer authenticity without exposing confidential patient information.

> **Current Stage:** Phase 0, Phase 1, Phase 1.1, and Phase 2 (Backend & Database Integration) completed. Authentication (`Phase 3`), report encryption/issuance (`Phase 4`), blockchain integration (`Phase 5`), live verification (`Phase 6`), and sharing (`Phase 7`) are scheduled next (see [docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md)).

## Live Production Frontend

- **Official Frontend URL:** `https://pramaansetu-frontend.vercel.app/`
- **Backend CORS Allowlist Target (Phases 2–10):** `https://pramaansetu-frontend.vercel.app`
- **Supabase Auth Redirect URLs Target (Phase 3):**
  - `https://pramaansetu-frontend.vercel.app/auth/verify-email`
  - `https://pramaansetu-frontend.vercel.app/auth/reset-password`
- **Public Verification & Share Link Origins (Phases 6–7):**
  - `https://pramaansetu-frontend.vercel.app/verify/<verification_id>`
  - `https://pramaansetu-frontend.vercel.app/share/<token>`

---

## Repository Structure

```text
PramaanSetu/
├── frontend/       # React 19 + TypeScript (strict) + Vite + Tailwind CSS v4
├── backend/        # FastAPI + SQLAlchemy 2.0 + Alembic + Pydantic + Pytest
├── blockchain/     # Solidity + Hardhat + OpenZeppelin smart contracts
├── references/     # Original brand logo and UI reference assets (unchanged)
├── docs/           # Complete system architecture and product documentation
├── scripts/        # Developer verification and automation scripts
├── .github/        # CI workflow definitions
├── .env.example    # Root environment variable template
├── .gitignore      # Excludes secrets, dependencies, virtual environments, build outputs
└── README.md
```

---

## Prerequisites

- **Node.js** `>= 20` (tested on `v24.12.0`) and **npm** (`11.6.2`; on Windows PowerShell if `npm.ps1` is blocked by execution policy, use `npm.cmd`)
- **Python** `>= 3.12` (tested on `3.14.2`)
- **Git** (`2.55.0`)

---

## Environment Setup

1. Copy the environment templates (never commit `.env` files):
   - `.env.example` -> `.env`
   - `frontend/.env.example` -> `frontend/.env.local`
   - `backend/.env.example` -> `backend/.env`
   - `blockchain/.env.example` -> `blockchain/.env`
2. Phase 0 runs locally with **zero external credentials or paid services**. External credentials (Supabase PostgreSQL/Auth/Storage, KMS key, Sepolia RPC & deployer wallet) are documented for Phases 2–10.

---

## Local Development Startup

### 1. Frontend (`http://localhost:5173`)

```bash
cd frontend
npm.cmd install
npm.cmd run dev
```

Build & quality checks:

```bash
npm.cmd --prefix frontend run typecheck
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run test
npm.cmd --prefix frontend run build
```

### 2. Backend (`http://localhost:8000`)

Create and activate virtual environment (Windows PowerShell):

```powershell
python -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements-dev.txt
```

Start the FastAPI server:

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Health check, database readiness & API docs:
- `GET http://127.0.0.1:8000/health`
- `GET http://127.0.0.1:8000/api/v1/health`
- `GET http://127.0.0.1:8000/api/v1/ready` (runs live `SELECT 1` probe against configured PostgreSQL)
- `GET http://127.0.0.1:8000/docs`

Alembic database migrations & safe rollback (`cd backend`):

```powershell
.\.venv\Scripts\alembic.exe current
.\.venv\Scripts\alembic.exe upgrade head
# Non-production recovery rollback of the latest revision only:
.\.venv\Scripts\alembic.exe downgrade -1
```

Environment variables (`backend/.env.example`, never commit secrets):
- `DATABASE_URL` / optional `MIGRATION_DATABASE_URL` (`postgresql+psycopg://...`, `DATABASE_SSL_MODE=require` or `verify-full` + `DATABASE_SSL_ROOT_CERT`)
- `CORS_ORIGINS` (`["http://localhost:5173","https://pramaansetu-frontend.vercel.app"]`)
- `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`
- Private storage buckets: `SUPABASE_REPORTS_BUCKET=medical-reports`, `SUPABASE_VERIFICATION_BUCKET=institution-verification`

Run backend lint and isolated test suite (`cd backend`):

```powershell
.\.venv\Scripts\python.exe -m ruff check app tests
.\.venv\Scripts\python.exe -m pytest -v
```

### 3. Blockchain (`http://127.0.0.1:8545`)

```bash
cd blockchain
npm.cmd install
npm.cmd run compile
npm.cmd run test
```

Start a local Hardhat node:

```bash
npm.cmd --prefix blockchain run node
```

Deploy Phase 0 foundation smoke contract to local Hardhat node:

```bash
npx.cmd --prefix blockchain hardhat run scripts/deploy-smoke.ts --network localhost
```

---

## Documentation Index

- [Product Requirements](docs/PRODUCT_REQUIREMENTS.md)
- [System Architecture](docs/SYSTEM_ARCHITECTURE.md)
- [Database Design](docs/DATABASE_DESIGN.md)
- [API Specification](docs/API_SPECIFICATION.md)
- [Blockchain Architecture](docs/BLOCKCHAIN_ARCHITECTURE.md)
- [Security Architecture](docs/SECURITY_ARCHITECTURE.md)
- [User Workflows](docs/USER_WORKFLOWS.md)
- [Design System](docs/DESIGN_SYSTEM.md)
- [Development Roadmap](docs/DEVELOPMENT_ROADMAP.md)
- [Phase 0 Completion Report](docs/PHASE_0_COMPLETION_REPORT.md)
- [Phase 1 Completion Report](docs/PHASE_1_COMPLETION_REPORT.md)
- [Phase 1.1 Completion Report](docs/PHASE_1_1_COMPLETION_REPORT.md)
- [Vercel Deployment Report](docs/VERCEL_DEPLOYMENT_REPORT.md)
- [Phase 2 Completion Report](docs/PHASE_2_COMPLETION_REPORT.md)
