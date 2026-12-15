// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title PramaanSetuRegistry
 * @notice Privacy-preserving healthcare report commitment and issuer trust registry.
 *         No patient names, medical diagnoses, contact details, or raw report files
 *         are ever written on-chain — only salted SHA-256 commitments and issuer keys.
 */
contract PramaanSetuRegistry is Ownable {
    struct ReportRecord {
        bytes32 commitmentHash;
        bytes32 revocationReasonHash;
        address issuer;
        uint64 issuedAt;
        uint32 versionNumber;
        bool exists;
        bool revoked;
    }

    mapping(address => bool) public authorizedIssuers;
    mapping(bytes32 => ReportRecord) private _records;

    event IssuerAuthorized(address indexed issuer, address indexed byAdmin);
    event IssuerRevoked(address indexed issuer, address indexed byAdmin);
    event ReportAnchored(
        bytes32 indexed reportKey,
        bytes32 indexed commitmentHash,
        address indexed issuer,
        uint32 versionNumber
    );
    event ReportSuperseded(
        bytes32 indexed reportKey,
        bytes32 indexed newCommitmentHash,
        address indexed issuer,
        uint32 newVersionNumber
    );
    event ReportRevoked(
        bytes32 indexed reportKey,
        address indexed actor,
        bytes32 reasonHash
    );

    error UnauthorizedIssuer(address account);
    error InvalidZeroInput();
    error ReportAlreadyRegistered(bytes32 reportKey);
    error ReportNotFound(bytes32 reportKey);
    error ReportAlreadyRevoked(bytes32 reportKey);
    error NotIssuingInstitution(bytes32 reportKey, address caller);

    modifier onlyAuthorizedIssuer() {
        if (!authorizedIssuers[msg.sender]) {
            revert UnauthorizedIssuer(msg.sender);
        }
        _;
    }

    constructor(address initialOwner) Ownable(initialOwner) {}

    function authorizeIssuer(address issuer) external onlyOwner {
        if (issuer == address(0)) revert InvalidZeroInput();
        authorizedIssuers[issuer] = true;
        emit IssuerAuthorized(issuer, msg.sender);
    }

    function revokeIssuer(address issuer) external onlyOwner {
        if (issuer == address(0)) revert InvalidZeroInput();
        authorizedIssuers[issuer] = false;
        emit IssuerRevoked(issuer, msg.sender);
    }

    function registerReportCommitment(
        bytes32 reportKey,
        bytes32 commitmentHash
    ) external onlyAuthorizedIssuer {
        if (reportKey == bytes32(0) || commitmentHash == bytes32(0)) {
            revert InvalidZeroInput();
        }
        if (_records[reportKey].exists) {
            revert ReportAlreadyRegistered(reportKey);
        }

        _records[reportKey] = ReportRecord({
            commitmentHash: commitmentHash,
            revocationReasonHash: bytes32(0),
            issuer: msg.sender,
            issuedAt: uint64(block.timestamp),
            versionNumber: 1,
            exists: true,
            revoked: false
        });

        emit ReportAnchored(reportKey, commitmentHash, msg.sender, 1);
    }

    function supersedeReportCommitment(
        bytes32 reportKey,
        bytes32 newCommitmentHash
    ) external onlyAuthorizedIssuer {
        if (reportKey == bytes32(0) || newCommitmentHash == bytes32(0)) {
            revert InvalidZeroInput();
        }
        ReportRecord storage rec = _records[reportKey];
        if (!rec.exists) revert ReportNotFound(reportKey);
        if (rec.issuer != msg.sender) {
            revert NotIssuingInstitution(reportKey, msg.sender);
        }
        if (rec.revoked) revert ReportAlreadyRevoked(reportKey);

        rec.commitmentHash = newCommitmentHash;
        rec.versionNumber += 1;

        emit ReportSuperseded(
            reportKey,
            newCommitmentHash,
            msg.sender,
            rec.versionNumber
        );
    }

    function revokeReport(bytes32 reportKey, bytes32 reasonHash) external {
        ReportRecord storage rec = _records[reportKey];
        if (!rec.exists) revert ReportNotFound(reportKey);
        bool isIssuer = msg.sender == rec.issuer && authorizedIssuers[msg.sender];
        if (!isIssuer && msg.sender != owner()) {
            revert NotIssuingInstitution(reportKey, msg.sender);
        }
        if (rec.revoked) revert ReportAlreadyRevoked(reportKey);

        rec.revoked = true;
        rec.revocationReasonHash = reasonHash;

        emit ReportRevoked(reportKey, msg.sender, reasonHash);
    }

    function verifyCommitment(
        bytes32 reportKey,
        bytes32 candidateCommitment
    )
        external
        view
        returns (
            bool exists,
            bool commitmentMatches,
            bool issuerTrusted,
            bool revoked,
            uint32 versionNumber,
            address issuer,
            uint64 issuedAt
        )
    {
        ReportRecord memory rec = _records[reportKey];
        if (!rec.exists) {
            return (false, false, false, false, 0, address(0), 0);
        }
        return (
            true,
            rec.commitmentHash == candidateCommitment,
            authorizedIssuers[rec.issuer],
            rec.revoked,
            rec.versionNumber,
            rec.issuer,
            rec.issuedAt
        );
    }
}
