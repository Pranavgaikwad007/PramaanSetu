import type { ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold tracking-tight",
  {
    variants: {
      tone: {
        neutral: "bg-periwinkle/35 text-navy",
        success: "bg-[var(--color-success-bg)] text-[var(--color-success-fg)]",
        warning: "bg-[var(--color-warning-bg)] text-[var(--color-warning-fg)]",
        danger: "bg-[var(--color-danger-bg)] text-[var(--color-danger-fg)]",
        info: "bg-[var(--color-info-bg)] text-[var(--color-info-fg)]",
        disabled: "bg-[var(--color-disabled-bg)] text-[var(--color-disabled-fg)]",
      },
    },
    defaultVariants: {
      tone: "neutral",
    },
  },
);

export interface BadgeProps extends VariantProps<typeof badgeVariants> {
  children: ReactNode;
  className?: string;
}

export function Badge({ tone, children, className }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)}>{children}</span>;
}

const STATUS_MAP: Record<
  string,
  { label: string; tone: NonNullable<VariantProps<typeof badgeVariants>["tone"]> }
> = {
  ACTIVE: { label: "Active", tone: "success" },
  APPROVED: { label: "Approved", tone: "success" },
  VERIFIED: { label: "Verified", tone: "success" },
  FULFILLED: { label: "Fulfilled", tone: "success" },
  CONFIRMED: { label: "Confirmed", tone: "success" },
  SUCCESS: { label: "Success", tone: "success" },
  DOCUMENT_INTEGRITY_VERIFIED: { label: "Integrity Verified", tone: "success" },
  REGISTERED_RECORD_FOUND: { label: "Record Registered", tone: "info" },
  PROCESSING: { label: "Processing", tone: "info" },
  PENDING: { label: "Pending", tone: "warning" },
  PENDING_REVIEW: { label: "Pending Review", tone: "warning" },
  PENDING_VERIFICATION: { label: "Pending Verification", tone: "warning" },
  UNVERIFIED: { label: "Unverified", tone: "warning" },
  PENDING_ANCHOR: { label: "Pending Anchor", tone: "warning" },
  VERIFICATION_PENDING: { label: "Anchor Pending", tone: "warning" },
  QUEUED: { label: "Queued", tone: "warning" },
  SUBMITTED: { label: "Submitted", tone: "info" },
  RETRY_SCHEDULED: { label: "Retry Scheduled", tone: "warning" },
  SUPERSEDED: { label: "Superseded", tone: "info" },
  REPORT_SUPERSEDED: { label: "Superseded Version", tone: "info" },
  REVOKED: { label: "Revoked", tone: "danger" },
  REPORT_REVOKED: { label: "Report Revoked", tone: "danger" },
  REJECTED: { label: "Rejected", tone: "danger" },
  SUSPENDED: { label: "Suspended", tone: "danger" },
  FAILED: { label: "Failed", tone: "danger" },
  DENIED: { label: "Denied", tone: "danger" },
  DOCUMENT_HASH_MISMATCH: { label: "Hash Mismatch", tone: "danger" },
  ISSUER_NOT_TRUSTED: { label: "Issuer Not Trusted", tone: "danger" },
  REPORT_NOT_FOUND: { label: "Not Found", tone: "neutral" },
  EXPIRED: { label: "Expired", tone: "disabled" },
  CANCELLED: { label: "Cancelled", tone: "disabled" },
  DRAFT: { label: "Draft", tone: "disabled" },
  VERIFICATION_UNAVAILABLE: { label: "Unavailable", tone: "warning" },
  NETWORK_ERROR: { label: "Network Error", tone: "danger" },
};

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const mapped = STATUS_MAP[status] ?? {
    label: status.replace(/_/g, " "),
    tone: "neutral" as const,
  };
  return (
    <Badge tone={mapped.tone} className={className}>
      {mapped.label}
    </Badge>
  );
}
