# PramaanSetu — Development Roadmap

## Phase Overview

| Phase | Focus | Primary Deliverables | Status |
| --- | --- | --- | --- |
| **Phase 0** | Project Initialization & Architecture | Monorepo structure, Vite+React+TS+Tailwind v4, FastAPI health API, Hardhat+OpenZeppelin workspace, env templates, `.gitignore`, 9 architecture docs, smoke tests | **Completed** (`v0.1.0`) |
| **Phase 1 / 1.1** | Complete Frontend, Responsive UI & Role Portals | Design tokens, landing page, public verifier UI, role-separated login/onboarding flows, dashboards (dev fixture preview), Vercel production deployment (`https://pramaansetu-frontend.vercel.app/`) | **Completed** (`v0.1.1`) |
| **Phase 2** | Backend & Database | Modular FastAPI architecture, SQLAlchemy 2.0 (16 tables), Alembic migrations (`0001`, `0002`), Supabase PostgreSQL + deny-by-default RLS, private storage buckets (`medical-reports`, `institution-verification`), readiness probe, fail-closed endpoint contracts, isolated Pytest & Vitest suites | **Completed (Pending Review)** |
| **Phase 3** | Authentication & RBAC | Supabase Auth integration, JWT validation middleware, email verification, password recovery, role-based guards, institution & doctor verification workflows | Planned (Next) |
| **Phase 4** | Medical Report Management | File upload validation, SHA-256 hashing, AES-256-GCM envelope encryption, private Supabase Storage upload/streaming, report versioning | Planned |
| **Phase 5** | Blockchain & Smart Contracts | `PramaanSetuRegistry.sol`, unit tests, Hardhat deployment scripts, Web3.py relayer, transaction monitoring & retry worker, Sepolia deployment | Planned |
| **Phase 6** | Report Verification Engine | Live public verification ID & QR verification, in-memory file tamper detection, issuer authenticity checks, `verification_events` telemetry | Planned |
| **Phase 7** | Secure Sharing & Consent | Doctor access requests, patient approve/reject API & UI, time-limited sharing grants, hashed share links, instant revocation | Planned |
| **Phase 8** | Admin, Notifications & Audit | Institution approval workflows, notifications feed, blockchain monitor dashboard, audit log explorer, analytics | Planned |
| **Phase 9** | Security, Testing & Optimization | End-to-end integration tests, smart contract edge-case/fuzz tests, rate limiting, security audit, performance tuning | Planned |
| **Phase 10** | Deployment & Documentation | Production backend deployment (Render/Railway), Supabase production hardening, Sepolia verification, runbooks & final docs | Planned |

## Exit Gate Discipline
Each phase transitions only after all automated builds, linters, type checks, and verification tests for that phase pass and are documented accurately.
