# PramaanSetu — Blockchain Architecture

## 1. Purpose & Privacy-First Design

Blockchain in PramaanSetu serves strictly as an **immutable cryptographic trust anchor and issuer registry**—never as a file store or patient database.

### Strict On-Chain Exclusion Policy
The following data is **forbidden** from smart contract arguments, storage, or emitted events:
- Patient names, emails, phone numbers, dates of birth, or government/medical IDs
- Diagnoses, test results, physician notes, or report titles
- Raw report files or cloud storage paths/URLs

### Privacy-Preserving Commitment Formula
For each report version, the backend computes:
1. `documentHash = SHA256(canonical_report_bytes)` (`32` bytes)
2. `salt = CSPRNG(32 bytes)` (stored off-chain in `report_versions.commitment_salt_hex`)
3. `reportIdHash = keccak256(abi.encodePacked(verification_id))` (`bytes32`)
4. `commitment = keccak256(abi.encodePacked(reportIdHash, documentHash, salt, versionNumber, institutionIdHash))` (`bytes32`)

Because `salt` is a high-entropy 256-bit secret kept off-chain, an observer inspecting the public Sepolia ledger cannot brute-force or correlate document hashes or patient identities.

## 2. Smart Contract Architecture (Phase 5 Target)

- **Solidity**: `^0.8.28` with OpenZeppelin Contracts (`AccessControl` / `Ownable`, `Pausable`).
- **Networks**:
  - Development: Local Hardhat EVM (`chainId: 31337`, `http://127.0.0.1:8545`)
  - Testnet: Ethereum Sepolia (`chainId: 11155111`)
- **Phase 0 Baseline**: `PramaanSetuFoundation.sol` validates Hardhat + OpenZeppelin compilation and test runner.

### Planned `PramaanSetuRegistry.sol` State & Functions (Phase 5)
- **Roles**: `DEFAULT_ADMIN_ROLE` (Platform Governance / Super Admin multisig/relayer), `AUTHORIZED_ISSUER_ROLE` (Approved Hospitals & Labs).
- **On-Chain Struct `ReportAnchor`**:
  - `bytes32 commitment`
  - `address issuer`
  - `uint32 version`
  - `bytes32 supersedesReportIdHash`
  - `uint64 issuedAt`
  - `uint8 status` (`1 = Active`, `2 = Superseded`, `3 = Revoked`)
- **Core Functions**:
  - `authorizeIssuer(address issuer, bytes32 institutionIdHash)`
  - `revokeIssuer(address issuer, string calldata reasonCode)`
  - `anchorReport(bytes32 reportIdHash, bytes32 commitment, uint32 version)`
  - `supersedeReport(bytes32 oldReportIdHash, bytes32 newReportIdHash, bytes32 newCommitment, uint32 newVersion)`
  - `revokeReport(bytes32 reportIdHash, string calldata reasonCode)`
  - `verifyAnchor(bytes32 reportIdHash)` (view)

## 3. Transaction Lifecycle, Failures & Retries

1. **Idempotent Queueing**: Backend records a `blockchain_transactions` row (`QUEUED`) before submitting via `Web3.py`.
2. **Nonce & Gas Management**: Backend fetches pending nonce and EIP-1559 fee estimates (`maxFeePerGas`, `maxPriorityFeePerGas`) with bounded ceiling checks.
3. **Failure Modes Handled**:
   - *RPC Timeout / Node Unavailable*: Transition to `RETRY_SCHEDULED` with exponential backoff; never fabricate a `tx_hash`.
   - *Underpriced / Stuck Pending Tx*: Replace-by-fee using same nonce if unconfirmed beyond SLA threshold.
   - *Revert (e.g., unauthorized issuer or duplicate `reportIdHash`)*: Mark `FAILED`, capture revert reason in `last_error`, alert admin & issuer.
4. **Confirmations**: Local Hardhat confirms immediately (`1` block); Sepolia requires `>= 2` confirmations before marking `anchor_status = CONFIRMED`.

## 4. Issuer Revocation & Report Supersession Semantics

- **Issuer Revocation**: If a hospital is compromised or suspended, `revokeIssuer()` blocks future anchoring immediately. Existing historical reports anchored while the issuer was authorized can be inspected with historical authorization context and flagged clearly if the issuer was later revoked for cause.
- **Report Supersession**: When a lab corrects an erroneous report, `supersedeReport()` atomically marks the prior `reportIdHash` as `Superseded` and links `newReportIdHash` (`Active`), ensuring verifiers checking an old QR code are alerted that a newer official version exists.
- **Report Revocation**: Marks a report `Revoked` on-chain; public verification returns `REVOKED_BY_ISSUER`.

## 5. Integrity vs. Issuer Authenticity vs. Clinical Accuracy

| Dimension | Answered By | Mechanism |
| --- | --- | --- |
| **Document Integrity** | PramaanSetu Verification Engine | Recomputes SHA-256 of candidate file + off-chain salt and checks equality with on-chain `commitment`. |
| **Issuer Authenticity** | Smart Contract + Institution Registry | Verifies `ReportAnchor.issuer` is an approved institution's authorized signer address. |
| **Clinical Accuracy** | Issuing Clinician & Institution | **Not verified by software or blockchain.** Cryptographic proof guarantees provenance and unaltered bytes, not medical correctness. |
