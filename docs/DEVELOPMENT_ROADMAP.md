# PramaanSetu — Development Roadmap

## Phase Overview

| Phase | Focus | Primary Deliverables | Status |
| --- | --- | --- | --- |
| **Phase 0** | Project Initialization & Architecture | Monorepo structure, Vite+React+TS+Tailwind v4, FastAPI health API, Hardhat+OpenZeppelin workspace, env templates, `.gitignore`, 9 architecture docs, smoke tests | **In Progress (Current)** |
| **Phase 1** | Complete Frontend & Responsive UI | Design tokens, shadcn/ui components, landing page, public verifier UI, role portal layouts, responsive navigation (with clean mock/typed API boundaries ready for Phase 2) | Planned |
| **Phase 2** | Backend & Database | SQLAlchemy 2.0 models, Alembic migrations, Supabase PostgreSQL connection, Pydantic schemas, repository/service layers | Planned |
| **Phase 3** | Authentication & RBAC | Supabase Auth integration, JWT validation middleware, email verification, password recovery, role-based guards, institution onboarding | Planned |
| **Phase 4** | Medical Report Management | File upload validation, SHA-256 hashing, AES-256-GCM envelope encryption, private Supabase Storage integration, report versioning | Planned |
| **Phase 5** | Blockchain & Smart Contracts | `PramaanSetuRegistry.sol`, unit tests, Hardhat deployment scripts, Web3.py relayer, transaction monitoring & retry worker, Sepolia deployment | Planned |
| **Phase 6** | Report Verification Engine | Public verification ID & QR verification, in-memory file tamper detection, issuer authenticity checks, verdict UX | Planned |
| **Phase 7** | Secure Sharing & Consent | Doctor access requests, patient approve/reject UI, time-limited sharing grants, share links, instant revocation | Planned |
| **Phase 8** | Admin, Notifications & Audit | Institution approval workflows, notifications feed, blockchain monitor dashboard, append-only audit log explorer, analytics | Planned |
| **Phase 9** | Security, Testing & Optimization | End-to-end integration tests, smart contract edge-case/fuzz tests, rate limiting, security audit, performance tuning | Planned |
| **Phase 10** | Deployment & Documentation | Vercel frontend, Render/Railway backend, Supabase production setup, Sepolia verification, runbooks & final docs | Planned |

## Exit Gate Discipline
Each phase transitions only after all automated builds, linters, type checks, and verification tests for that phase pass and are documented accurately.
