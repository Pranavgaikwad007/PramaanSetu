import {
  AlertOctagon,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  FileWarning,
  HelpCircle,
  Info,
  ShieldAlert,
  ShieldCheck,
  WifiOff,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { formatDateTime } from "@/lib/fileValidation";
import type { VerificationResult, VerificationVerdict } from "@/types/domain";

const VERDICT_META: Record<
  VerificationVerdict,
  {
    title: string;
    toneClass: string;
    icon: typeof ShieldCheck;
  }
> = {
  DOCUMENT_INTEGRITY_VERIFIED: {
    title: "Document Integrity & Record Verified",
    toneClass: "border-teal/30 bg-[var(--color-success-bg)]/60 text-teal",
    icon: ShieldCheck,
  },
  REGISTERED_RECORD_FOUND: {
    title: "Registered Record Found (File Not Yet Checked)",
    toneClass: "border-royal/30 bg-[var(--color-info-bg)]/60 text-royal",
    icon: Info,
  },
  DOCUMENT_HASH_MISMATCH: {
    title: "Modified or Tampered Document Detected",
    toneClass:
      "border-red-300 bg-[var(--color-danger-bg)]/70 text-[var(--color-danger-fg)]",
    icon: FileWarning,
  },
  REPORT_NOT_FOUND: {
    title: "Report Record Not Found",
    toneClass: "border-navy/15 bg-cloud text-navy",
    icon: HelpCircle,
  },
  REPORT_REVOKED: {
    title: "Report Revoked by Issuer",
    toneClass:
      "border-red-300 bg-[var(--color-danger-bg)]/70 text-[var(--color-danger-fg)]",
    icon: AlertOctagon,
  },
  REPORT_SUPERSEDED: {
    title: "Report Superseded by Newer Version",
    toneClass: "border-royal/30 bg-[var(--color-info-bg)]/60 text-royal",
    icon: Info,
  },
  ISSUER_NOT_TRUSTED: {
    title: "Issuing Institution Not Trusted",
    toneClass:
      "border-red-300 bg-[var(--color-danger-bg)]/70 text-[var(--color-danger-fg)]",
    icon: ShieldAlert,
  },
  VERIFICATION_PENDING: {
    title: "Blockchain Registration Pending",
    toneClass:
      "border-amber-300 bg-[var(--color-warning-bg)]/70 text-[var(--color-warning-fg)]",
    icon: Clock,
  },
  VERIFICATION_UNAVAILABLE: {
    title: "Live Verification Service Unavailable",
    toneClass:
      "border-amber-300 bg-[var(--color-warning-bg)]/70 text-[var(--color-warning-fg)]",
    icon: AlertTriangle,
  },
  NETWORK_ERROR: {
    title: "Network Error During Verification",
    toneClass:
      "border-red-300 bg-[var(--color-danger-bg)]/70 text-[var(--color-danger-fg)]",
    icon: WifiOff,
  },
};

export function VerificationResultPanel({ result }: { result: VerificationResult }) {
  const meta = VERDICT_META[result.verdict];
  const Icon = meta.icon;

  return (
    <Card className="overflow-hidden">
      <div className={`border-b px-6 py-5 ${meta.toneClass}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <Icon className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="font-display text-xl font-bold text-navy">{meta.title}</h2>
              <p className="mt-1 text-sm text-charcoal/85">{result.message}</p>
            </div>
          </div>
          <StatusBadge status={result.verdict} />
        </div>
      </div>

      <CardHeader className="pb-2">
        <CardTitle className="text-base">Verification Summary (Zero-PII)</CardTitle>
      </CardHeader>

      <CardContent className="space-y-4">
        {result.isDevelopmentFixture ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-950">
            Development Fixture Output: Results below come from synthetic Phase 1
            fixtures. Live on-chain verification is scheduled for Phase 6.
          </div>
        ) : null}

        {!result.fileIntegrityChecked &&
        (result.verdict === "REGISTERED_RECORD_FOUND" ||
          result.verdict === "REPORT_SUPERSEDED") ? (
          <div className="rounded-xl border border-royal/20 bg-periwinkle/20 px-4 py-3 text-xs text-navy">
            <strong>Important:</strong> A Verification ID or QR lookup confirms only that
            a record identifier is registered. It does <strong>not</strong> verify your
            physical or PDF file until you upload the file to check its SHA-256 hash.
          </div>
        ) : null}

        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-xl bg-cloud p-3">
            <dt className="text-xs text-charcoal/60">Verification ID</dt>
            <dd className="mt-1 font-mono font-semibold text-navy">
              {result.verificationId || "—"}
            </dd>
          </div>

          <div className="rounded-xl bg-cloud p-3">
            <dt className="text-xs text-charcoal/60">Issuing Institution</dt>
            <dd className="mt-1 flex items-center gap-1.5 font-semibold text-navy">
              <Building2 className="h-4 w-4 text-teal" aria-hidden="true" />
              <span>{result.issuerName ?? "Not identified"}</span>
            </dd>
          </div>

          <div className="rounded-xl bg-cloud p-3">
            <dt className="text-xs text-charcoal/60">Issuer Registry Status</dt>
            <dd className="mt-1 font-medium text-navy">
              {result.issuerTrusted === null
                ? "Unknown"
                : result.issuerTrusted
                  ? result.isDevelopmentFixture
                    ? "Authorized Institution (Fixture)"
                    : "Approved & Trusted Institution"
                  : "Not Trusted / Suspended"}
            </dd>
          </div>

          <div className="rounded-xl bg-cloud p-3">
            <dt className="text-xs text-charcoal/60">Report Category & Version</dt>
            <dd className="mt-1 font-medium text-navy">
              {result.reportCategory
                ? `${result.reportCategory} • Version ${result.reportVersion ?? 1}`
                : "—"}
            </dd>
          </div>

          <div className="rounded-xl bg-cloud p-3">
            <dt className="text-xs text-charcoal/60">Blockchain Anchoring Status</dt>
            <dd className="mt-1 font-mono text-xs text-navy">
              {result.blockchainNetwork
                ? `${result.blockchainNetwork} • ${result.transactionReference}`
                : result.blockchainStatus
                  ? `${result.blockchainStatus} (Off-chain cryptographic verification active)`
                  : "—"}
            </dd>
          </div>

          <div className="rounded-xl bg-cloud p-3">
            <dt className="text-xs text-charcoal/60">Issued / Checked Timestamp</dt>
            <dd className="mt-1 text-xs text-charcoal/80">
              {result.issuedAt
                ? `Issued ${formatDateTime(result.issuedAt)}`
                : `Checked ${formatDateTime(result.checkedAt)}`}
            </dd>
          </div>
        </dl>

        {result.documentHashChecked ? (
          <div className="rounded-xl border border-navy/10 bg-cloud p-3.5 text-xs">
            <p className="font-semibold text-navy">
              Uploaded Document SHA-256 (Browser Web Crypto):
            </p>
            <p className="mt-1 break-all font-mono text-charcoal/85">
              {result.documentHashChecked}
            </p>
            {result.expectedDocumentHash ? (
              <>
                <p className="mt-2 font-semibold text-navy">
                  {result.isDevelopmentFixture
                    ? "Registered Fixture Commitment Digest:"
                    : "Registered Report SHA-256 Digest:"}
                </p>
                <p className="mt-1 break-all font-mono text-charcoal/85">
                  {result.expectedDocumentHash}
                </p>
              </>
            ) : null}
          </div>
        ) : null}

        {result.revocationReason ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-900">
            <strong>Revocation Reason:</strong> {result.revocationReason}
          </div>
        ) : null}

        <div className="flex items-start gap-2 rounded-xl border border-navy/10 bg-white p-3.5 text-xs text-charcoal/75">
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-teal"
            aria-hidden="true"
          />
          <p>
            <strong>Scope Notice:</strong> PramaanSetu checks cryptographic document
            integrity and issuer authorization only. It does not reveal private patient
            information and does not assess clinical accuracy or medical advice.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
