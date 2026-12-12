import { Copy, ExternalLink, QrCode } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Link } from "react-router";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/useToast";

export function QrCodeDisplay({
  verificationId,
  compact = false,
}: {
  verificationId: string;
  compact?: boolean;
}) {
  const { showToast } = useToast();
  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:5173";
  const verificationUrl = `${origin}/verify/${encodeURIComponent(verificationId)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(verificationUrl);
      showToast({
        variant: "success",
        title: "Verification URL copied",
        description: verificationUrl,
      });
    } catch {
      showToast({
        variant: "warning",
        title: "Copy unavailable",
        description: "Clipboard permission is restricted in this browser context.",
      });
    }
  };

  return (
    <div className="flex flex-col items-center rounded-2xl border border-navy/10 bg-cloud/70 p-4 text-center">
      <div className="rounded-2xl border border-navy/10 bg-white p-3 shadow-xs">
        <QRCodeSVG
          value={verificationUrl}
          size={compact ? 116 : 156}
          bgColor="#ffffff"
          fgColor="#102E42"
          level="M"
        />
      </div>
      <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-navy">
        <QrCode className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
        <span className="font-mono">{verificationId}</span>
      </div>
      <p className="mt-1 text-[11px] text-charcoal/65">
        Encodes non-PII public verification URL only
      </p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <Button variant="outline" size="sm" onClick={handleCopy}>
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          Copy Link
        </Button>
        <Link to={`/verify/${encodeURIComponent(verificationId)}`}>
          <Button variant="soft" size="sm">
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Open Verifier
          </Button>
        </Link>
      </div>
    </div>
  );
}
