export const MAX_REPORT_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_REPORT_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
] as const;

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export function validateMedicalReportFile(file: File): FileValidationResult {
  if (file.size === 0) {
    return { valid: false, error: "The selected file is empty (0 bytes)." };
  }

  if (file.size > MAX_REPORT_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: "File exceeds the 10 MB maximum upload limit.",
    };
  }

  const lowerName = file.name.toLowerCase();
  const hasAllowedExtension =
    lowerName.endsWith(".pdf") ||
    lowerName.endsWith(".png") ||
    lowerName.endsWith(".jpg") ||
    lowerName.endsWith(".jpeg");

  const hasAllowedMime =
    ALLOWED_REPORT_MIME_TYPES.includes(
      file.type as (typeof ALLOWED_REPORT_MIME_TYPES)[number],
    ) || file.type === "";

  if (!hasAllowedExtension || !hasAllowedMime) {
    return {
      valid: false,
      error: "Only PDF, PNG, or JPEG medical report files are permitted.",
    };
  }

  return { valid: true };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatShortDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
