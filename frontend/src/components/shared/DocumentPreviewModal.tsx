import { useEffect, useState } from "react";
import { FileText, Lock } from "lucide-react";
import { Dialog } from "@/components/ui/Dialog";
import { StatusBadge } from "@/components/ui/Badge";
import { formatFileSize } from "@/lib/fileValidation";

export function DocumentPreviewModal({
  open,
  onClose,
  title,
  localFile,
  fixtureSummary,
  mimeType,
  fileSizeBytes,
  verificationId,
  lifecycleStatus,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  localFile?: File | null;
  fixtureSummary?: string;
  mimeType?: string;
  fileSizeBytes?: number;
  verificationId?: string;
  lifecycleStatus?: string;
}) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !localFile) {
      setObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(localFile);
    setObjectUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [open, localFile]);

  const isImage = localFile?.type.startsWith("image/") || mimeType?.startsWith("image/");
  const isPdf = localFile?.type === "application/pdf" || mimeType === "application/pdf";

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description="Client-side document preview"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-charcoal/70">
          {verificationId ? (
            <span className="rounded-full bg-periwinkle/35 px-3 py-1 font-mono font-medium text-navy">
              {verificationId}
            </span>
          ) : null}
          {lifecycleStatus ? <StatusBadge status={lifecycleStatus} /> : null}
          {fileSizeBytes ? <span>{formatFileSize(fileSizeBytes)}</span> : null}
        </div>

        {objectUrl && isImage ? (
          <div className="overflow-hidden rounded-2xl border border-navy/10 bg-cloud p-2">
            <img
              src={objectUrl}
              alt={title}
              className="mx-auto max-h-[60vh] w-auto rounded-xl object-contain"
            />
          </div>
        ) : objectUrl && isPdf ? (
          <div className="space-y-2">
            <iframe
              src={objectUrl}
              title={title}
              className="h-[60vh] w-full rounded-2xl border border-navy/10"
            />
            <div className="flex justify-end">
              <a
                href={objectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-royal hover:underline"
              >
                Open decrypted PDF in new tab
              </a>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-navy/10 bg-cloud p-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-periwinkle/35 text-navy">
              {localFile ? (
                <FileText className="h-6 w-6" />
              ) : (
                <Lock className="h-6 w-6" />
              )}
            </div>
            <h4 className="mt-3 font-display text-base font-semibold text-navy">
              {localFile
                ? "Local file selected for upload"
                : "Encrypted Off-Chain Document (Phase 1 Preview)"}
            </h4>
            <p className="mx-auto mt-2 max-w-lg text-sm text-charcoal/75">
              {fixtureSummary ??
                "In production, raw medical files are stored encrypted with AES-256-GCM in private Supabase Storage and streamed only after server-side authorization and consent verification (Phases 2–4)."}
            </p>
          </div>
        )}
      </div>
    </Dialog>
  );
}
