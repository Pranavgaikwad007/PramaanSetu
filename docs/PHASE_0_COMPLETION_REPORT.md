# PramaanSetu — Phase 0 Completion Report

**Project**: PramaanSetu (*Verify • Share • Trust in Healthcare*)  
**Phase**: Phase 0 — Project Initialization and System Architecture  
**Report Date**: 2026-12-12  

---

## 1. Executive Summary

Phase 0 of **PramaanSetu** has been completed. The monorepo is initialized with Git, environment templates, ignore rules, CI workflow definitions, and three runnable, tested service workspaces (`frontend/`, `backend/`, `blockchain/`). All nine system architecture documents have been authored under `docs/`, original design reference assets in `references/` remain unmodified, and startup instructions are documented in `README.md`.

No Phase 1+ application features (full UI, database models, Supabase auth, encryption pipelines, or production registry contracts) were prematurely implemented.

---

## 2. Completed Tasks

1. Inspected workspace and preserved original reference assets (`references/logo.webp.png` and `references/ui-reference.png.jpeg`).
2. Verified toolchain availability (`Node.js`, `npm.cmd`, `Python`, `Git`).
3. Initialized Git repository at the workspace root.
4. Initialized `frontend/` with React 19, TypeScript (strict mode), Vite, Tailwind CSS v4, shadcn/ui configuration (`components.json`), Lucide React, Motion, React Router, TanStack Query, React Hook Form, Zod, ESLint, Prettier, and Vitest.
5. Initialized `backend/` with a dedicated Python virtual environment (`backend/.venv`), FastAPI, SQLAlchemy, Alembic, Pydantic, Pydantic Settings, Cryptography, Uvicorn, Ruff, and Pytest.
6. Implemented FastAPI health-check endpoints (`GET /api/v1/health` and `GET /health`) and verified live server startup.
7. Initialized `blockchain/` with Hardhat, OpenZeppelin Contracts, TypeScript, and a minimal `PramaanSetuFoundation.sol` Phase 0 contract configured for local Hardhat (`chainId 31337`) and optional Sepolia (`chainId 11155111`).
8. Created root and service-level `.env.example` templates with zero hardcoded secrets.
9. Configured `.gitignore` to exclude secrets, `node_modules/`, `.venv/`, build outputs, caches, and Hardhat artifacts.
10. Authored all 9 required architecture documents in `docs/` plus `README.md`, `scripts/verify-phase0.ps1`, and `.github/workflows/ci.yml`.
11. Executed smoke tests, linters, typechecks, and production builds across all three workspaces.

---

## 3. Actual Technology and Dependency Versions

### Runtime & CLI Toolchain
- **Node.js**: `v24.12.0`
- **npm**: `11.6.2` (invoked via `npm.cmd` in Windows PowerShell due to execution policy on `npm.ps1`)
- **Python**: `3.14.2` (planned stack targeted Python `3.12+`; host system provides `3.14.2`, with `requires-python = ">=3.12"` in `backend/pyproject.toml`)
- **Git**: `2.55.0.windows.5`

### Frontend (`frontend/package-lock.json`)
- `react`: `19.3.1`
- `react-dom`: `19.3.1`
- `vite`: `7.3.8`
- `typescript`: `5.7.3`
- `tailwindcss`: `4.3.5`
- `@tailwindcss/vite`: `4.3.5`
- `lucide-react`: `0.475.0`
- `motion`: `12.43.0`
- `react-router`: `7.18.7`
- `@tanstack/react-query`: `5.108.7`
- `react-hook-form`: `7.93.0`
- `zod`: `3.25.76`
- `vitest`: `3.2.7`
- `eslint`: `9.39.5`

### Backend (`backend/.venv`)
- `fastapi`: `0.168.0`
- `uvicorn`: `0.56.0`
- `pydantic`: `2.14.4`
- `pydantic-settings`: `2.16.4`
- `SQLAlchemy`: `2.1.10`
- `alembic`: `1.20.1`
- `cryptography`: `46.0.7`
- `httpx`: `0.29.0`
- `pytest`: `8.4.2`
- `ruff`: `0.17.7`

### Blockchain (`blockchain/package-lock.json`)
- `hardhat`: `2.30.0`
- `@nomicfoundation/hardhat-toolbox`: `5.0.0`
- `@openzeppelin/contracts`: `5.6.1`
- `ethers`: `6.17.0`
- `typescript`: `5.7.3`
- Solidity compiler (`solc`): `0.8.28`

---

## 4. Final Repository Structure

```text
PramaanSetu/
├── .github/workflows/ci.yml
├── .env.example
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── .venv/                       (gitignored)
│   ├── alembic/.gitkeep
│   ├── app/
│   │   ├── api/v1/endpoints/health.py
│   │   ├── api/v1/router.py
│   │   ├── core/config.py
│   │   ├── db/__init__.py
│   │   ├── models/__init__.py
│   │   ├── schemas/health.py
│   │   ├── services/__init__.py
│   │   └── main.py
│   ├── pyproject.toml
│   ├── requirements-dev.txt
│   ├── requirements.txt
│   └── tests/test_health.py
├── blockchain/
│   ├── .env.example
│   ├── artifacts/                   (gitignored)
│   ├── cache/                       (gitignored)
│   ├── contracts/PramaanSetuFoundation.sol
│   ├── hardhat.config.ts
│   ├── node_modules/                (gitignored)
│   ├── package-lock.json
│   ├── package.json
│   ├── scripts/deploy-smoke.ts
│   ├── test/PramaanSetuFoundation.test.ts
│   ├── tsconfig.json
│   └── typechain-types/             (gitignored)
├── docs/
│   ├── API_SPECIFICATION.md
│   ├── BLOCKCHAIN_ARCHITECTURE.md
│   ├── DATABASE_DESIGN.md
│   ├── DESIGN_SYSTEM.md
│   ├── DEVELOPMENT_ROADMAP.md
│   ├── PHASE_0_COMPLETION_REPORT.md
│   ├── PRODUCT_REQUIREMENTS.md
│   ├── SECURITY_ARCHITECTURE.md
│   ├── SYSTEM_ARCHITECTURE.md
│   └── USER_WORKFLOWS.md
├── frontend/
│   ├── .env.example
│   ├── .prettierrc
│   ├── components.json
│   ├── dist/                        (gitignored)
│   ├── eslint.config.js
│   ├── index.html
│   ├── node_modules/                (gitignored)
│   ├── package-lock.json
│   ├── package.json
│   ├── src/
│   │   ├── components/ui/.gitkeep
│   │   ├── features/.gitkeep
│   │   ├── hooks/.gitkeep
│   │   ├── lib/utils.ts
│   │   ├── services/health.ts
│   │   ├── styles/index.css
│   │   ├── test/setup.ts
│   │   ├── types/.gitkeep
│   │   ├── App.test.tsx
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── vite-env.d.ts
│   ├── tsconfig.app.json
│   ├── tsconfig.json
│   ├── tsconfig.node.json
│   └── vite.config.ts
├── references/
│   ├── logo.webp.png                (unchanged)
│   └── ui-reference.png.jpeg        (unchanged)
└── scripts/
    └── verify-phase0.ps1
```

---

## 5. Commands Executed

- Environment inspection: `node --version`, `npm --version`, `npm.cmd --version`, `python --version`, `git --version`, `where.exe python`, `python -m pip --version`
- Git initialization & verification: `git init`, `git status -s`, `git ls-files --others --exclude-standard`
- Frontend setup & checks: `npm.cmd --prefix frontend install`, `npm.cmd --prefix frontend install -D @types/node`, `npx.cmd --prefix frontend prettier --write ...`, `npm.cmd --prefix frontend run format:check`, `npm.cmd --prefix frontend run typecheck`, `npm.cmd --prefix frontend run lint`, `npm.cmd --prefix frontend run test`, `npm.cmd --prefix frontend run build`
- Backend setup & checks: `python -m venv backend/.venv`, `backend\.venv\Scripts\python.exe -m pip install -r backend\requirements-dev.txt`, `backend\.venv\Scripts\python.exe -m ruff check backend\app backend\tests`, `backend\.venv\Scripts\python.exe -m pytest -v backend\tests`, live `uvicorn app.main:app` startup + `Invoke-RestMethod http://127.0.0.1:8000/api/v1/health`
- Blockchain setup & checks: `npm.cmd --prefix blockchain install`, `npm.cmd --prefix blockchain run typecheck`, `npm.cmd --prefix blockchain run compile`, `npm.cmd --prefix blockchain run test`

---

## 6. Build and Test Results

| Check | Result | Observed Output Summary |
| --- | --- | --- |
| Frontend Prettier (`format:check`) | **PASS** | `All matched files use Prettier code style!` |
| Frontend TypeScript (`typecheck`) | **PASS** | `tsc -b --noEmit` exited `0` with no errors |
| Frontend ESLint (`lint`) | **PASS** | `eslint .` exited `0` with no warnings/errors |
| Frontend Vitest (`test`) | **PASS** | `1 passed` (`src/App.test.tsx`) |
| Frontend Vite Build (`build`) | **PASS** | `1644 modules transformed`, `dist/` built in `2.47s` |
| Backend Ruff (`ruff check`) | **PASS** | `All checks passed!` |
| Backend Pytest (`pytest`) | **PASS** | `2 passed` (`test_v1_health_check`, `test_root_health_check`), 1 Starlette `httpx2` deprecation warning |
| Backend Live Uvicorn `/api/v1/health` | **PASS** | Returned `{"status":"ok","service":"PramaanSetu API","version":"0.1.0","environment":"development",...}` |
| Blockchain TypeScript (`typecheck`) | **PASS** | `tsc --noEmit` exited `0` |
| Blockchain Compile (`hardhat compile`) | **PASS** (unsandboxed) | Compiled 3 Solidity files (`solc 0.8.28`), generated 16 TypeChain typings |
| Blockchain Test (`hardhat test`) | **PASS** (unsandboxed) | `1 passing (384ms)` (`PramaanSetuFoundation`) |

---

## 7. Local Development URLs

- **Frontend (Vite dev server)**: `http://localhost:5173`
- **Backend API (Uvicorn)**: `http://127.0.0.1:8000`
- **Backend Health Check**: `http://127.0.0.1:8000/api/v1/health`
- **Backend Interactive OpenAPI Docs**: `http://127.0.0.1:8000/docs`
- **Local Hardhat JSON-RPC Node**: `http://127.0.0.1:8545` (`chainId: 31337`)

---

## 8. Required External Credentials (For Phases 2–10)

Phase 0 requires **zero** external credentials or paid services. Later phases will require configuring the following environment variables (left blank in `.env.example` templates):
- `DATABASE_URL` (Supabase PostgreSQL connection string — Phase 2)
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET` (Supabase Auth & Private Storage — Phases 2–4)
- `DOCUMENT_MASTER_KEY_ID` / `DOCUMENT_ENVELOPE_KEY_B64` (KMS key ID or local 32-byte key for AES-256-GCM DEK wrapping — Phase 4)
- `SEPOLIA_RPC_URL`, `DEPLOYER_PRIVATE_KEY`, `ISSUER_SIGNER_PRIVATE_KEY`, `ETHERSCAN_API_KEY` (Ethereum Sepolia testnet deployment & relayer — Phases 5 & 10)

---

## 9. Remaining Issues and Blockers

1. **PowerShell Script Execution Policy (`npm.ps1`)**: Running bare `npm` in PowerShell is blocked by the host's Windows PowerShell execution policy (`PSSecurityException`). Workaround verified: invoke `npm.cmd` and `npx.cmd` directly.
2. **Hardhat User-Profile Config Write in Isolated Sandbox**: Running `hardhat compile` / `hardhat test` inside a restricted filesystem sandbox fails with `EPERM: operation not permitted, mkdir 'C:\Users\PRANAV GAIKWAD\AppData\Roaming\hardhat-nodejs'`. Running Hardhat in a normal user shell (or with sandbox bypass) succeeds cleanly.
3. **Database / Web3 Backend Drivers Deferred**: `psycopg` / `asyncpg` and `web3` Python dependencies are intentionally deferred until Phase 2 (database setup) and Phase 5 (Web3.py relayer) to avoid unconfigured runtime dependencies and keep Phase 0 minimal.

---

## 10. Architecture Decisions and Reasoning

- **Privacy-Preserving Salted Commitments On-Chain**: Only `reportIdHash`, salted `commitment`, authorized `issuer` address, `version`, `supersedesReportIdHash`, and lifecycle `status` are planned on-chain. This guarantees zero PII/PHI exposure on public ledgers while preserving cryptographic tamper detection.
- **Server-Side Envelope Encryption + Private Supabase Storage**: Encrypting each report with a per-version DEK (AES-256-GCM) wrapped by a KEK keeps files unreadable even if storage buckets or raw database rows are inspected independently.
- **FastAPI as Single Authorization & Crypto Boundary**: Centralizing RBAC, consent evaluation, encryption/decryption, and blockchain relaying inside FastAPI ensures the browser never receives storage service keys, master encryption keys, or blockchain signing keys.
- **Tailwind CSS v4 + Design Tokens in CSS (`@theme`)**: Aligning `frontend/src/styles/index.css` directly with `#C3CCE2`, `#F7F9FC`, `#102E42`, `#176F70`, `#2864D7`, `#202630`, `Space Grotesk`, and `Inter` sets a clean, token-driven foundation for Phase 1.

---

## 11. Files Created or Modified

All files listed in `git ls-files --others --exclude-standard` above were created during Phase 0, except the two pre-existing files in `references/` (`logo.webp.png` and `ui-reference.png.jpeg`), which were preserved untouched.

---

## 12. Phase 1 Readiness Assessment

**Status: READY FOR PHASE 1.**  
- Frontend toolchain, strict TypeScript configuration, Tailwind CSS v4 tokens, shadcn/ui config, React Router, TanStack Query, ESLint, Prettier, and Vitest are installed and verified.
- Complete UI design tokens, component guidelines, typography, color palette, and responsive layouts derived from `references/logo.webp.png` and `references/ui-reference.png.jpeg` are documented in `docs/DESIGN_SYSTEM.md`.
- Backend and blockchain workspaces compile, lint, and pass smoke tests cleanly.
