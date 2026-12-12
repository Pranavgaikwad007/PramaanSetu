# PramaanSetu — System Architecture

## 1. Architectural Overview

PramaanSetu follows a **hybrid off-chain encrypted storage + on-chain cryptographic commitment** architecture arranged as a modular monorepo:

1. **Frontend (`frontend/`)**: React 19 + TypeScript (strict) + Vite + Tailwind CSS v4 + shadcn/ui + TanStack Query. Communicates exclusively with FastAPI over HTTPS/REST and Supabase Auth for session authentication.
2. **Backend (`backend/`)**: Python FastAPI application acting as the **single enforcement boundary** for authorization, AES-256-GCM envelope encryption, private Supabase Storage access, SHA-256 hashing, consent validation, audit logging, and Web3.py blockchain orchestration.
3. **Database & Storage (Supabase PostgreSQL + Private Storage)**: Stores relational domain state, encrypted file metadata, consent grants, audit events, and AES-256-GCM encrypted report blobs in private non-public buckets.
4. **Blockchain (`blockchain/`)**: Solidity smart contracts (OpenZeppelin-backed) deployed to local Hardhat network (development) and Ethereum Sepolia (testnet). Stores only minimal non-PII trust anchors: authorized issuer addresses, report verification IDs, privacy-preserving cryptographic commitments, version pointers, and revocation status.

## 2. High-Level Architecture Diagram

```mermaid
flowchart LR
    subgraph Client["Client Layer (React 19 + Vite)"]
        UI["Role Portals & Public Verifier"]
    end

    subgraph Auth["Supabase Auth"]
        JWT["JWT & Email Verification"]
    end

    subgraph API["Backend API Layer (FastAPI)"]
        RBAC["RBAC & Consent Guard"]
        Crypto["SHA-256 & AES-256-GCM Engine"]
        Verify["Verification Engine"]
        Audit["Audit & Notification Service"]
        Relayer["Web3.py Tx Orchestrator"]
    end

    subgraph Data["Supabase Data & Storage"]
        PG["PostgreSQL (SQLAlchemy + Alembic)"]
        Bucket["Private Storage Bucket (Ciphertext Only)"]
    end

    subgraph Chain["EVM Blockchain (Hardhat / Sepolia)"]
        SC["PramaanSetu Registry Contract"]
    end

    UI -->|HTTPS + Bearer JWT| RBAC
    UI <-->|Sign-in / Refresh| JWT
    RBAC --> Crypto
    RBAC --> Verify
    RBAC --> Audit
    Crypto --> Bucket
    RBAC --> PG
    Audit --> PG
    Relayer -->|JSON-RPC| SC
    Verify -->|Read Commitments & Issuer State| SC
    Relayer --> PG
```

## 3. Core Architectural Boundaries

### 3.1 Trust Boundary: Off-Chain vs. On-Chain
- **Never on-chain**: Patient names, emails, phone numbers, dates of birth, hospital MRNs, diagnoses, clinical notes, raw PDFs/images, or storage URLs.
- **On-chain only**:
  - `reportIdHash` (`bytes32` derived from unique verification UUID)
  - `commitment` (`bytes32` privacy-preserving commitment binding document hash + salt + issuer metadata)
  - `issuer` (`address` of verified healthcare institution)
  - `version` (`uint32`), `supersedesReportIdHash` (`bytes32`), `status` (`Active | Superseded | Revoked`), `issuedAt` (`uint64`)

### 3.2 Trust Boundary: Client vs. Backend vs. Storage
- The frontend **never** holds storage service-role keys, master encryption keys, or blockchain signing private keys.
- Private Supabase Storage buckets have **public access disabled** and direct client listing disabled. All encrypted report downloads flow through FastAPI authorization and consent checks.

### 3.3 Verification Model Distinction
PramaanSetu explicitly separates three distinct concepts across UI, API, and documentation:
1. **Document Integrity**: Cryptographic proof that the bytes of the presented document match the SHA-256 digest committed at issuance (`H(document) == committed digest`).
2. **Issuer Authenticity**: Cryptographic proof that the commitment was anchored by an Ethereum address authorized in the smart contract registry and linked to an approved institution in PostgreSQL.
3. **Clinical Accuracy**: Medical validity of observations/diagnoses inside the report. **Outside the scope of cryptographic verification**—always remains the responsibility of the issuing healthcare institution and clinician.

## 4. Service Responsibilities

| Component | Technology | Responsibilities |
| --- | --- | --- |
| `frontend` | React 19, Vite, TS, Tailwind v4 | Role dashboards, QR generation/scanning, verifier UX, consent management, form validation (Zod) |
| `backend` | FastAPI, SQLAlchemy 2.0, Pydantic | Auth middleware, RBAC, encryption/decryption, hashing, consent evaluation, Web3.py relayer, audit trail |
| `blockchain` | Solidity, Hardhat, OpenZeppelin | Immutable commitment registry, issuer registry governance, versioning & revocation state machine |
| `supabase` | PostgreSQL, Auth, Private Storage | Identity provider, ACID relational metadata, encrypted binary object storage |

## 5. Asynchronous Blockchain Anchoring & Reconciliation

1. When an authorized hospital uploads a report, the backend encrypts and stores the ciphertext immediately in private storage and creates a `report_versions` row (`anchor_status = PENDING`) plus a `blockchain_transactions` row (`status = QUEUED`).
2. A background task/worker submits the transaction via Web3.py, records `tx_hash`, and transitions status to `SUBMITTED`.
3. A receipt monitor polls for confirmations (`>= 1` local, `>= 2-3` Sepolia) and marks the anchor `CONFIRMED`, or schedules bounded retries with nonce management on transient RPC/gas failures.
4. During `PENDING`/`SUBMITTED` windows, verification honestly reports `PENDING_ANCHOR` rather than faking confirmation.
