import { useRef, useState, type DragEvent } from "react";
import { FileCheck2, FileWarning, UploadCloud, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { formatFileSize, validateMedicalReportFile } from "@/lib/fileValidation";
import { cn } from "@/lib/utils";

export function FileDropzone({
  file,
  onFileSelected,
  accept = ".pdf,.png,.jpg,.jpeg",
  label = "Upload medical report (PDF, PNG, or JPEG up to 10 MB)",
}: {
  file: File | null;
  onFileSelected: (file: File | null) => void;
  accept?: string;
  label?: string;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCandidate = (candidate: File | undefined) => {
    if (!candidate) return;
    const validation = validateMedicalReportFile(candidate);
    if (!validation.valid) {
      setError(validation.error ?? "Invalid file.");
      onFileSelected(null);
      return;
    }
    setError(null);
    onFileSelected(candidate);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    handleCandidate(event.dataTransfer.files[0]);
  };

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cn(
          "relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-colors",
          dragging
            ? "border-royal bg-periwinkle/25"
            : error
              ? "border-red-300 bg-red-50/40"
              : "border-navy/20 bg-cloud/70 hover:border-royal/60",
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="sr-only"
          aria-label={label}
          onChange={(e) => handleCandidate(e.target.files?.[0])}
        />

        {file ? (
          <div className="flex w-full max-w-md items-center justify-between gap-3 rounded-xl border border-teal/25 bg-white px-4 py-3 text-left">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-success-bg)] text-teal">
                <FileCheck2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-navy">{file.name}</p>
                <p className="text-xs text-charcoal/65">
                  {formatFileSize(file.size)} • {file.type || "Document"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onFileSelected(null);
                setError(null);
                if (inputRef.current) inputRef.current.value = "";
              }}
              className="rounded-full p-1.5 text-charcoal/60 hover:bg-periwinkle/30 hover:text-navy"
              aria-label="Remove selected file"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <>
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-periwinkle/40 text-royal">
              <UploadCloud className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm font-semibold text-navy">
              Drag and drop your medical report here
            </p>
            <p className="mt-1 text-xs text-charcoal/65">{label}</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => inputRef.current?.click()}
            >
              Choose File
            </Button>
          </>
        )}
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-2 flex items-center gap-1.5 text-xs font-medium text-red-700"
        >
          <FileWarning className="h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : null}
    </div>
  );
}
