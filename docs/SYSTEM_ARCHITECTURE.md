# PramaanSetu — System Architecture

## 1. Architectural Overview

PramaanSetu follows a **hybrid off-chain encrypted storage + on-chain cryptographic commitment** architecture arranged as a modular monorepo:

1. **Frontend (`frontend/`)**: React 19 + TypeScript (strict) + Vite + Tailwind CSS v4 + TanStack Query. Deployed at `https://pramaansetu-frontend.vercel.app/` with SPA routing rewrites, strict production route guards, and non-duplicated `/api/v1` API URL construction (`src/services/apiClient.ts`, `src/services/health.ts`).
2. **Backend (`backend/`)**: Modular Python FastAPI application acting as the **single enforcement boundary**:
   ```text
   backend/
     app/
       main.py                 # App factory, explicit CORS, CorrelationIdMiddleware, exception handlers
       core/                   # config.py, database.py, exceptions.py, logging.py, security.py
       api/                    # dependencies.py, v1/router.py, v1/endpoints/*.py
       models/                 # 16 SQLAlchemy 2.0 ORM models + enums + base mixins
       schemas/                # Pydantic request/response, pagination, and error envelopes
       repositories/           # Session-injected data-access repositories
       services/               # Health readiness & private storage foundation services
       integrations/supabase/  # Private Storage REST client & object key naming builders
       utils/                  # Correlation IDs and SHA-256 hex helpers
     alembic/                  # Migration env + revisions (0001 initial schema, 0002 RLS & audit guard)
     tests/                    # Isolated Pytest integration, migration, security, and contract suite
   ```
3. **Database & Storage (Supabase PostgreSQL + Private Storage)**: 16 relational PostgreSQL tables behind Supavisor Session Pooler (port 5432, TLS in transit) with deny-by-default RLS, plus two private buckets (`medical-reports`, `institution-verification`).
4. **Blockchain (`blockchain/`)**: Solidity smart contracts (OpenZeppelin-backed) prepared for local Hardhat (`chainId 31337`) and Ethereum Sepolia (`chainId 11155111`) deployment in Phase 5.

## 2. High-Level Architecture Diagram

```mermaid
flowchart LR
    subgraph Client["Client Layer (React 19 + Vite)"]
        UI["Role Portals & Public Verifier"]
    end

    subgraph Auth["Supabase Auth (Phase 3)"]
        JWT["JWT & Email Verification"]
    end

    subgraph API["Backend API Layer (FastAPI)"]
        Core["CORS + Correlation Middleware + Error Envelopes"]
        Ready["Health & DB Readiness (/api/v1/ready)"]
        RBAC["Fail-Closed Auth Guard (Phase 3 JWT)"]
        Repos["SQLAlchemy 2.0 Repositories (16 Tables)"]
        StorageSvc["Private Storage Foundation"]
    end

    subgraph Data["Supabase Data & Storage"]
        PG["PostgreSQL (Session Pooler + RLS)"]
        Bucket1["Private Bucket: medical-reports"]
        Bucket2["Private Bucket: institution-verification"]
    end

    subgraph Chain["EVM Blockchain (Phase 5)"]
        SC["PramaanSetu Registry Contract"]
    end

    UI -->|HTTPS REST| Core
    Core --> Ready
    Core --> RBAC
    Ready --> PG
    RBAC --> Repos --> PG
    RBAC --> StorageSvc
    StorageSvc --> Bucket1
    StorageSvc --> Bucket2
    UI <-->|Phase 3| JWT
    RBAC -.->|Phase 5 Web3.py| SC
```

## 3. Core Architectural Boundaries

### 3.1 Explicit CORS Origins & Production Safety
- Allowed origins are explicitly configured via `CORS_ORIGINS` (`http://localhost:5173` for local Vite development and `https://pramaansetu-frontend.vercel.app` for deployed Vercel frontend), with wildcard `*` rejected at settings validation.
- In production frontend builds without a deployed backend (`VITE_API_BASE_URL` unset), API requests cleanly surface integration-pending states and never call `localhost`.

### 3.2 Trust Boundary: Off-Chain vs. On-Chain
- **Never on-chain**: Patient names, emails, phone numbers, dates of birth, hospital MRNs, diagnoses, clinical notes, raw PDFs/images, or storage URLs.
- **Verification Model Distinction**: Document Integrity (hash match), Issuer Authenticity (authorized issuer registry state), and Clinical Accuracy (strictly outside cryptographic scope).
