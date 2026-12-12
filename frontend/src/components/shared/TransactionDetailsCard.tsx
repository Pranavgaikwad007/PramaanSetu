import { Cpu, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/useToast";
import { formatDateTime } from "@/lib/fileValidation";
import type { BlockchainTransaction } from "@/types/domain";

export function TransactionDetailsCard({
  tx,
  canRetry = false,
}: {
  tx: BlockchainTransaction;
  canRetry?: boolean;
}) {
  const { showToast } = useToast();

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-periwinkle/35 text-royal">
            <Cpu className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <CardTitle className="text-base">{tx.txType.replace(/_/g, " ")}</CardTitle>
            <p className="text-xs text-charcoal/65">{tx.network}</p>
          </div>
        </div>
        <StatusBadge status={tx.status} />
      </CardHeader>
      <CardContent className="space-y-2.5 text-xs">
        <div className="flex justify-between gap-2">
          <span className="text-charcoal/65">Fixture Tx Reference</span>
          <span className="font-mono font-medium text-navy">{tx.txReference}</span>
        </div>
        {tx.relatedReportVerificationId ? (
          <div className="flex justify-between gap-2">
            <span className="text-charcoal/65">Report Verification ID</span>
            <span className="font-mono font-medium text-navy">
              {tx.relatedReportVerificationId}
            </span>
          </div>
        ) : null}
        <div className="flex justify-between gap-2">
          <span className="text-charcoal/65">Block / Confirmations</span>
          <span className="font-medium text-navy tabular-nums">
            {tx.blockNumber ? `#${tx.blockNumber} (${tx.confirmations} conf)` : "Pending"}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-charcoal/65">Timestamp</span>
          <span className="text-charcoal/85">{formatDateTime(tx.timestamp)}</span>
        </div>
        {tx.lastError ? (
          <div className="rounded-xl bg-[var(--color-danger-bg)] p-2.5 text-[var(--color-danger-fg)]">
            {tx.lastError}
          </div>
        ) : null}
        {canRetry && tx.status === "FAILED" ? (
          <Button
            variant="outline"
            size="sm"
            className="mt-2 w-full"
            onClick={() =>
              showToast({
                variant: "info",
                title: "Blockchain retry requires Phase 5 backend",
                description:
                  "Safe nonce-managed transaction retries will execute via Web3.py in Phase 5.",
              })
            }
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Queue Retry (Phase 5)
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}
