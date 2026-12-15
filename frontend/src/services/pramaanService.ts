import {
  DEV_ACCESS_REQUESTS,
  DEV_AUDIT_EVENTS,
  DEV_INSTITUTIONS,
  DEV_NOTIFICATIONS,
  DEV_REPORTS,
  DEV_SHARING_GRANTS,
  DEV_TEAM_MEMBERS,
  DEV_TRANSACTIONS,
} from "@/fixtures/devFixtures";
import { computeFileSha256 } from "@/lib/crypto";
import {
  BackendIntegrationPendingError,
  IS_BACKEND_CONFIGURED,
} from "@/services/apiClient";
import { portalApi } from "@/services/portalApi";
import type {
  AccessRequest,
  AuditEvent,
  BlockchainTransaction,
  Institution,
  InstitutionMembership,
  MedicalReport,
  Notification,
  SharingGrant,
  VerificationResult,
} from "@/types/domain";

/**
 * Compile-time production safety check:
 * Development preview fixtures are only exposed in Vite dev mode (`import.meta.env.DEV`).
 * Production builds (`vite build`) enforce strict backend API integration boundaries.
 */
export const IS_DEV_FIXTURE_MODE =
  import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEV_PREVIEW !== "false";

function requireDevFixturesEnabled(featureName: string, phaseHint: string): void {
  if (!IS_DEV_FIXTURE_MODE) {
    throw new BackendIntegrationPendingError(featureName, phaseHint);
  }
}

export async function lookupVerificationById(rawId: string): Promise<VerificationResult> {
  const verificationId = rawId.trim().toUpperCase();
  const checkedAt = new Date().toISOString();

  if (!verificationId) {
    return {
      verdict: "REPORT_NOT_FOUND",
      verificationId: "",
      checkedAt,
      documentHashChecked: null,
      expectedDocumentHash: null,
      fileIntegrityChecked: false,
      issuerName: null,
      issuerTrusted: null,
      reportCategory: null,
      reportVersion: null,
      issuedAt: null,
      blockchainNetwork: null,
      transactionReference: null,
      isDevelopmentFixture: IS_DEV_FIXTURE_MODE,
      message: "Enter a valid Verification ID to run a lookup.",
    };
  }

  if (verificationId === "PS-TEST-NETWORK-ERR") {
    return {
      verdict: "NETWORK_ERROR",
      verificationId,
      checkedAt,
      documentHashChecked: null,
      expectedDocumentHash: null,
      fileIntegrityChecked: false,
      issuerName: null,
      issuerTrusted: null,
      reportCategory: null,
      reportVersion: null,
      issuedAt: null,
      blockchainNetwork: null,
      transactionReference: null,
      isDevelopmentFixture: IS_DEV_FIXTURE_MODE,
      message:
        "Network communication error while contacting the verification service. Retry shortly.",
    };
  }

  if (verificationId === "PS-TEST-UNAVAILABLE") {
    return {
      verdict: "VERIFICATION_UNAVAILABLE",
      verificationId,
      checkedAt,
      documentHashChecked: null,
      expectedDocumentHash: null,
      fileIntegrityChecked: false,
      issuerName: null,
      issuerTrusted: null,
      reportCategory: null,
      reportVersion: null,
      issuedAt: null,
      blockchainNetwork: null,
      transactionReference: null,
      isDevelopmentFixture: IS_DEV_FIXTURE_MODE,
      message: "Live blockchain verification service is temporarily unavailable.",
    };
  }

  if (IS_BACKEND_CONFIGURED) {
    try {
      const apiRes = await portalApi.publicVerifyById(verificationId, "ID_LOOKUP");
      return {
        verdict: apiRes.verdict as VerificationResult["verdict"],
        verificationId: apiRes.verification_id,
        checkedAt: apiRes.checked_at,
        documentHashChecked: apiRes.document_hash_checked,
        expectedDocumentHash: apiRes.expected_document_hash,
        fileIntegrityChecked: apiRes.file_integrity_checked,
        issuerName: apiRes.issuer_name,
        issuerTrusted: apiRes.issuer_trusted,
        reportCategory: apiRes.report_category,
        reportVersion: apiRes.report_version,
        issuedAt: apiRes.issued_at,
        blockchainNetwork: apiRes.blockchain_network,
        transactionReference: apiRes.transaction_reference,
        blockchainStatus: apiRes.blockchain_status,
        isDevelopmentFixture: false,
        message: apiRes.message,
      };
    } catch {
      return {
        verdict: "NETWORK_ERROR",
        verificationId,
        checkedAt,
        documentHashChecked: null,
        expectedDocumentHash: null,
        fileIntegrityChecked: false,
        issuerName: null,
        issuerTrusted: null,
        reportCategory: null,
        reportVersion: null,
        issuedAt: null,
        blockchainNetwork: null,
        transactionReference: null,
        isDevelopmentFixture: false,
        message:
          "Unable to contact the PramaanSetu verification service right now. Check connection and retry.",
      };
    }
  }

  if (!IS_DEV_FIXTURE_MODE) {
    return {
      verdict: "VERIFICATION_UNAVAILABLE",
      verificationId,
      checkedAt,
      documentHashChecked: null,
      expectedDocumentHash: null,
      fileIntegrityChecked: false,
      issuerName: null,
      issuerTrusted: null,
      reportCategory: null,
      reportVersion: null,
      issuedAt: null,
      blockchainNetwork: null,
      transactionReference: null,
      isDevelopmentFixture: false,
      message:
        "Backend verification API integration is scheduled for Phase 6. No simulated verification was performed.",
    };
  }

  if (verificationId === "PS-DEMO-UNTRUSTED") {
    return {
      verdict: "ISSUER_NOT_TRUSTED",
      verificationId,
      checkedAt,
      documentHashChecked: null,
      expectedDocumentHash: null,
      fileIntegrityChecked: false,
      issuerName: "Unverified Health Clinic (Suspended Demo)",
      issuerTrusted: false,
      reportCategory: "General",
      reportVersion: 1,
      issuedAt: "2026-11-05T11:00:00Z",
      blockchainNetwork: "Hardhat Local (31337)",
      transactionReference: "DEV-FIXTURE-UNTRUSTED",
      isDevelopmentFixture: true,
      message:
        "Issuer is currently suspended or not authorized in the institution trust registry.",
    };
  }

  const report = DEV_REPORTS.find(
    (item) => item.verificationId.toUpperCase() === verificationId,
  );

  if (!report) {
    return {
      verdict: "REPORT_NOT_FOUND",
      verificationId,
      checkedAt,
      documentHashChecked: null,
      expectedDocumentHash: null,
      fileIntegrityChecked: false,
      issuerName: null,
      issuerTrusted: null,
      reportCategory: null,
      reportVersion: null,
      issuedAt: null,
      blockchainNetwork: null,
      transactionReference: null,
      isDevelopmentFixture: true,
      message: "No matching report record was found in the Phase 1 development fixtures.",
    };
  }

  const institution = DEV_INSTITUTIONS.find((i) => i.id === report.institutionId);
  const tx = DEV_TRANSACTIONS.find(
    (t) => t.relatedReportVerificationId === report.verificationId,
  );

  if (report.lifecycleStatus === "REVOKED") {
    return {
      verdict: "REPORT_REVOKED",
      verificationId: report.verificationId,
      checkedAt,
      documentHashChecked: null,
      expectedDocumentHash: report.currentVersion.documentSha256,
      fileIntegrityChecked: false,
      issuerName: report.institutionName,
      issuerTrusted: institution?.onchainAuthorized ?? false,
      reportCategory: report.reportCategory,
      reportVersion: report.currentVersion.versionNumber,
      revocationReason:
        report.revocationReason ?? "Revoked by issuing healthcare institution.",
      issuedAt: report.currentVersion.createdAt,
      blockchainNetwork: tx?.network ?? "Hardhat Local (31337)",
      transactionReference: tx?.txReference ?? report.currentVersion.onchainCommitmentRef,
      isDevelopmentFixture: true,
      message:
        "This report has been explicitly revoked by the issuing institution and must not be relied upon.",
    };
  }

  if (report.lifecycleStatus === "PENDING_ANCHOR") {
    return {
      verdict: "VERIFICATION_PENDING",
      verificationId: report.verificationId,
      checkedAt,
      documentHashChecked: null,
      expectedDocumentHash: report.currentVersion.documentSha256,
      fileIntegrityChecked: false,
      issuerName: report.institutionName,
      issuerTrusted: institution?.onchainAuthorized ?? true,
      reportCategory: report.reportCategory,
      reportVersion: report.currentVersion.versionNumber,
      issuedAt: report.currentVersion.createdAt,
      blockchainNetwork: tx?.network ?? "Ethereum Sepolia (11155111)",
      transactionReference: tx?.txReference ?? report.currentVersion.onchainCommitmentRef,
      isDevelopmentFixture: true,
      message:
        "Record is queued for blockchain anchoring. Await confirmation before final verification.",
    };
  }

  if (report.currentVersion.versionNumber > 1) {
    return {
      verdict: "REPORT_SUPERSEDED",
      verificationId: report.verificationId,
      checkedAt,
      documentHashChecked: null,
      expectedDocumentHash: report.currentVersion.documentSha256,
      fileIntegrityChecked: false,
      issuerName: report.institutionName,
      issuerTrusted: institution?.onchainAuthorized ?? true,
      reportCategory: report.reportCategory,
      reportVersion: report.currentVersion.versionNumber,
      supersededByVerificationId: `${report.verificationId} (v${report.currentVersion.versionNumber})`,
      issuedAt: report.currentVersion.createdAt,
      blockchainNetwork: tx?.network ?? "Hardhat Local (31337)",
      transactionReference: tx?.txReference ?? report.currentVersion.onchainCommitmentRef,
      isDevelopmentFixture: true,
      message:
        "A corrected version exists for this report. Upload your exact PDF copy to verify whether you hold the latest version.",
    };
  }

  return {
    verdict: "REGISTERED_RECORD_FOUND",
    verificationId: report.verificationId,
    checkedAt,
    documentHashChecked: null,
    expectedDocumentHash: report.currentVersion.documentSha256,
    fileIntegrityChecked: false,
    issuerName: report.institutionName,
    issuerTrusted: institution?.onchainAuthorized ?? true,
    reportCategory: report.reportCategory,
    reportVersion: report.currentVersion.versionNumber,
    issuedAt: report.currentVersion.createdAt,
    blockchainNetwork: tx?.network ?? "Hardhat Local (31337)",
    transactionReference: tx?.txReference ?? report.currentVersion.onchainCommitmentRef,
    isDevelopmentFixture: true,
    message:
      "Registered record found in development fixtures. Upload the document file to verify byte-level SHA-256 document integrity.",
  };
}

export async function verifyReportFileAgainstId(
  rawId: string,
  file: File,
): Promise<VerificationResult> {
  const verificationId = rawId.trim().toUpperCase();
  const computedHash = await computeFileSha256(file);

  if (IS_BACKEND_CONFIGURED) {
    try {
      const apiRes = await portalApi.publicVerifyByFile(
        verificationId,
        file,
        "FILE_UPLOAD",
      );
      return {
        verdict: apiRes.verdict as VerificationResult["verdict"],
        verificationId: apiRes.verification_id,
        checkedAt: apiRes.checked_at,
        documentHashChecked: apiRes.document_hash_checked ?? computedHash,
        expectedDocumentHash: apiRes.expected_document_hash,
        fileIntegrityChecked: apiRes.file_integrity_checked,
        issuerName: apiRes.issuer_name,
        issuerTrusted: apiRes.issuer_trusted,
        reportCategory: apiRes.report_category,
        reportVersion: apiRes.report_version,
        issuedAt: apiRes.issued_at,
        blockchainNetwork: apiRes.blockchain_network,
        transactionReference: apiRes.transaction_reference,
        blockchainStatus: apiRes.blockchain_status,
        isDevelopmentFixture: false,
        message: apiRes.message,
      };
    } catch {
      return {
        verdict: "NETWORK_ERROR",
        verificationId,
        checkedAt: new Date().toISOString(),
        documentHashChecked: computedHash,
        expectedDocumentHash: null,
        fileIntegrityChecked: false,
        issuerName: null,
        issuerTrusted: null,
        reportCategory: null,
        reportVersion: null,
        issuedAt: null,
        blockchainNetwork: null,
        transactionReference: null,
        isDevelopmentFixture: false,
        message:
          "Unable to reach the verification service while comparing file integrity. Retry shortly.",
      };
    }
  }

  const baseLookup = await lookupVerificationById(rawId);

  if (
    baseLookup.verdict === "REPORT_NOT_FOUND" ||
    baseLookup.verdict === "NETWORK_ERROR" ||
    baseLookup.verdict === "VERIFICATION_UNAVAILABLE"
  ) {
    return {
      ...baseLookup,
      documentHashChecked: computedHash,
      fileIntegrityChecked: false,
    };
  }

  if (baseLookup.verdict === "REPORT_REVOKED") {
    return {
      ...baseLookup,
      documentHashChecked: computedHash,
      fileIntegrityChecked: true,
    };
  }

  if (
    baseLookup.expectedDocumentHash &&
    computedHash.toLowerCase() === baseLookup.expectedDocumentHash.toLowerCase()
  ) {
    return {
      ...baseLookup,
      verdict: "DOCUMENT_INTEGRITY_VERIFIED",
      documentHashChecked: computedHash,
      fileIntegrityChecked: true,
      message:
        "Development fixture match: Browser-computed SHA-256 digest matches the fixture commitment. Live on-chain verification is scheduled for Phase 6.",
    };
  }

  return {
    ...baseLookup,
    verdict: "DOCUMENT_HASH_MISMATCH",
    documentHashChecked: computedHash,
    fileIntegrityChecked: true,
    message:
      "Document hash mismatch: The uploaded file's SHA-256 digest does not match the registered commitment for this Verification ID.",
  };
}

export function getPatientReports(): MedicalReport[] {
  requireDevFixturesEnabled("Patient reports", "Phases 2–4");
  return DEV_REPORTS;
}

export function getInstitutionReports(): MedicalReport[] {
  requireDevFixturesEnabled("Institution reports", "Phases 2–4");
  return DEV_REPORTS;
}

export function getInstitutions(): Institution[] {
  requireDevFixturesEnabled("Institution registry", "Phases 2–3");
  return DEV_INSTITUTIONS;
}

export function getTeamMembers(): InstitutionMembership[] {
  requireDevFixturesEnabled("Institution team management", "Phase 3");
  return DEV_TEAM_MEMBERS;
}

export function getTransactions(): BlockchainTransaction[] {
  requireDevFixturesEnabled("Blockchain transaction monitor", "Phase 5");
  return DEV_TRANSACTIONS;
}

export function getAccessRequests(): AccessRequest[] {
  requireDevFixturesEnabled("Access requests", "Phase 7");
  return DEV_ACCESS_REQUESTS;
}

export function getSharingGrants(): SharingGrant[] {
  requireDevFixturesEnabled("Sharing grants", "Phase 7");
  return DEV_SHARING_GRANTS;
}

export function getNotifications(): Notification[] {
  requireDevFixturesEnabled("Notifications", "Phase 8");
  return DEV_NOTIFICATIONS;
}

export function getAuditEvents(): AuditEvent[] {
  requireDevFixturesEnabled("Audit events", "Phase 8");
  return DEV_AUDIT_EVENTS;
}
