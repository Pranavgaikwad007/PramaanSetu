import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import {
  Camera,
  CameraOff,
  FileSearch,
  Hash,
  QrCode,
  Search,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { useNavigate, useParams } from "react-router";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input, Label } from "@/components/ui/FormControls";
import { computeFileSha256 } from "@/lib/crypto";
import { VerificationResultPanel } from "@/pages/public/VerificationResultPanel";
import {
  IS_DEV_FIXTURE_MODE,
  lookupVerificationById,
  verifyReportFileAgainstId,
} from "@/services/pramaanService";
import { cn } from "@/lib/utils";
import type { VerificationResult } from "@/types/domain";

type VerifyMethod = "id" | "file" | "qr";

function extractVerificationIdFromQr(payload: string): string | null {
  const trimmed = payload.trim();
  if (!trimmed) return null;
  if (/^PS-[A-Z0-9-]+$/i.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  try {
    const parsed = new URL(trimmed);
    const match = parsed.pathname.match(/\/verify\/([^/]+)/i);
    if (match?.[1]) {
      return decodeURIComponent(match[1]).toUpperCase();
    }
  } catch {
    // not a URL
  }
  return null;
}

export function VerifyPage() {
  const { verificationId: routeVerificationId } = useParams();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<VerifyMethod>("id");
  const [verificationIdInput, setVerificationIdInput] = useState(
    routeVerificationId ?? "",
  );
  const [idError, setIdError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localSha256, setLocalSha256] = useState<string | null>(null);
  const [isHashing, setIsHashing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<VerificationResult | null>(null);

  // Camera QR scanner state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [qrScanError, setQrScanError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    if (activeTab !== "qr") {
      stopCamera();
    }
  }, [activeTab, stopCamera]);

  useEffect(() => {
    if (!routeVerificationId) return;
    setVerificationIdInput(routeVerificationId);
    let cancelled = false;
    setIsSubmitting(true);
    lookupVerificationById(routeVerificationId)
      .then((res) => {
        if (!cancelled) setResult(res);
      })
      .finally(() => {
        if (!cancelled) setIsSubmitting(false);
      });
    return () => {
      cancelled = true;
    };
  }, [routeVerificationId]);

  const handleLookupById = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = verificationIdInput.trim();
    if (cleaned.length < 4) {
      setIdError("Enter a Verification ID of at least 4 characters.");
      return;
    }
    setIdError(null);
    setIsSubmitting(true);
    try {
      const res = await lookupVerificationById(cleaned);
      setResult(res);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFileChange = async (file: File | null) => {
    setSelectedFile(file);
    setLocalSha256(null);
    if (!file) return;
    setIsHashing(true);
    try {
      const digest = await computeFileSha256(file);
      setLocalSha256(digest);
    } catch {
      setLocalSha256(null);
    } finally {
      setIsHashing(false);
    }
  };

  const handleVerifyUploadedFile = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = verificationIdInput.trim();
    if (cleaned.length < 4) {
      setIdError("Enter the Verification ID printed on the report.");
      return;
    }
    if (!selectedFile) return;
    setIdError(null);
    setIsSubmitting(true);
    try {
      const res = await verifyReportFileAgainstId(cleaned, selectedFile);
      setResult(res);
    } finally {
      setIsSubmitting(false);
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    setQrScanError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "Camera access is unavailable in this browser context. Use QR image upload or manual Verification ID entry.",
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const scanFrame = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas || !streamRef.current) return;
        if (video.readyState === video.HAVE_ENOUGH_DATA) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const decoded = jsQR(imgData.data, imgData.width, imgData.height);
            if (decoded?.data) {
              const extracted = extractVerificationIdFromQr(decoded.data);
              if (extracted) {
                stopCamera();
                setVerificationIdInput(extracted);
                navigate(`/verify/${encodeURIComponent(extracted)}`);
                return;
              }
              setQrScanError(
                "QR code recognized, but it does not contain a valid PramaanSetu verification link.",
              );
            }
          }
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      };
      rafRef.current = requestAnimationFrame(scanFrame);
    } catch {
      setCameraError(
        "Camera permission was denied or no camera device is available. Use manual ID entry below.",
      );
      stopCamera();
    }
  };

  return (
    <PublicLayout atmosphericBg>
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="text-center">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-teal">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Public Verification Portal
          </p>
          <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-navy sm:text-4xl">
            Verify Medical Report Authenticity
          </h1>
          <p className="mx-auto mt-2.5 max-w-2xl text-sm text-charcoal/80 sm:text-base">
            Check whether a report record is registered by an authorized healthcare
            institution and verify its SHA-256 document integrity without accessing
            private patient information.
          </p>
        </div>

        {/* Method Tabs */}
        <Card className="mt-8 overflow-hidden">
          <div
            role="tablist"
            aria-label="Verification methods"
            className="grid grid-cols-1 border-b border-navy/10 bg-cloud/70 sm:grid-cols-3"
          >
            {(
              [
                {
                  key: "id",
                  label: "1. Verification ID",
                  icon: Search,
                },
                {
                  key: "file",
                  label: "2. Upload Report File",
                  icon: Upload,
                },
                {
                  key: "qr",
                  label: "3. Scan QR Code",
                  icon: QrCode,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.key)}
                  className={cn(
                    "flex items-center justify-center gap-2 px-4 py-4 text-sm font-semibold transition-colors cursor-pointer",
                    selected
                      ? "border-b-2 border-royal bg-white text-navy"
                      : "text-charcoal/70 hover:bg-white/60 hover:text-navy",
                  )}
                >
                  <Icon className="h-4 w-4 text-royal" aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <CardContent className="p-6 sm:p-8">
            {activeTab === "id" ? (
              <form onSubmit={handleLookupById} className="space-y-4">
                <div>
                  <Label htmlFor="verify-id-input">Verification ID</Label>
                  <div className="mt-2 flex flex-col gap-3 sm:flex-row">
                    <Input
                      id="verify-id-input"
                      value={verificationIdInput}
                      onChange={(e) => setVerificationIdInput(e.target.value)}
                      placeholder="e.g. PS-DEMO-2026-001"
                      aria-invalid={Boolean(idError)}
                    />
                    <Button
                      type="submit"
                      variant="royal"
                      disabled={isSubmitting}
                      className="shrink-0"
                    >
                      <FileSearch className="h-4 w-4" aria-hidden="true" />
                      {isSubmitting ? "Checking..." : "Lookup Record"}
                    </Button>
                  </div>
                  {idError ? (
                    <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
                      {idError}
                    </p>
                  ) : null}
                </div>

                {IS_DEV_FIXTURE_MODE ? (
                  <div className="rounded-2xl bg-cloud p-4 text-xs">
                    <p className="font-semibold text-navy">
                      Synthetic Development Test IDs:
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {[
                        "PS-DEMO-2026-001",
                        "PS-DEMO-2026-002",
                        "PS-DEMO-2026-003",
                        "PS-DEMO-2026-004",
                        "PS-DEMO-UNTRUSTED",
                      ].map((sampleId) => (
                        <button
                          key={sampleId}
                          type="button"
                          onClick={() => setVerificationIdInput(sampleId)}
                          className="rounded-full border border-navy/15 bg-white px-3 py-1 font-mono font-medium text-navy hover:bg-periwinkle/30 cursor-pointer"
                        >
                          {sampleId}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </form>
            ) : null}

            {activeTab === "file" ? (
              <form onSubmit={handleVerifyUploadedFile} className="space-y-5">
                <div>
                  <Label htmlFor="file-verify-id">Report Verification ID</Label>
                  <Input
                    id="file-verify-id"
                    value={verificationIdInput}
                    onChange={(e) => setVerificationIdInput(e.target.value)}
                    placeholder="Enter the Verification ID shown on the document"
                    className="mt-1.5"
                  />
                  {idError ? (
                    <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
                      {idError}
                    </p>
                  ) : null}
                </div>

                <div>
                  <Label className="mb-1.5">Candidate Medical Report File</Label>
                  <FileDropzone file={selectedFile} onFileSelected={handleFileChange} />
                </div>

                {isHashing ? (
                  <p className="text-xs font-medium text-royal">
                    Calculating SHA-256 digest in browser via Web Crypto API...
                  </p>
                ) : localSha256 ? (
                  <div className="rounded-2xl border border-navy/10 bg-cloud p-4 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-navy">
                      <Hash className="h-4 w-4 text-teal" aria-hidden="true" />
                      Browser-Computed SHA-256 Digest
                    </div>
                    <p className="mt-1.5 break-all font-mono text-charcoal/80">
                      {localSha256}
                    </p>
                    <p className="mt-1.5 text-[11px] text-charcoal/65">
                      Note: Local hash calculation does not verify authenticity until
                      compared against the registered commitment.
                    </p>
                  </div>
                ) : null}

                <Button
                  type="submit"
                  variant="royal"
                  disabled={!selectedFile || isHashing || isSubmitting}
                >
                  {isSubmitting ? "Verifying Integrity..." : "Verify File Against Record"}
                </Button>
              </form>
            ) : null}

            {activeTab === "qr" ? (
              <div className="space-y-5">
                <div className="rounded-2xl border border-navy/10 bg-cloud p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-base font-bold text-navy">
                        Camera QR Scanner
                      </h2>
                      <p className="text-xs text-charcoal/70">
                        Camera streams stop automatically when you leave or switch tabs.
                      </p>
                    </div>
                    {cameraActive ? (
                      <Button variant="outline" size="sm" onClick={stopCamera}>
                        <CameraOff className="h-4 w-4" aria-hidden="true" />
                        Stop Camera
                      </Button>
                    ) : (
                      <Button variant="royal" size="sm" onClick={startCamera}>
                        <Camera className="h-4 w-4" aria-hidden="true" />
                        Start Camera Scan
                      </Button>
                    )}
                  </div>

                  {cameraActive ? (
                    <div className="mt-4 overflow-hidden rounded-2xl border border-navy/15 bg-black">
                      <video
                        ref={videoRef}
                        muted
                        playsInline
                        className="mx-auto max-h-72 w-full object-contain"
                      />
                      <canvas ref={canvasRef} className="hidden" />
                    </div>
                  ) : null}

                  {cameraError ? (
                    <p role="alert" className="mt-3 text-xs font-medium text-amber-800">
                      {cameraError}
                    </p>
                  ) : null}
                  {qrScanError ? (
                    <p role="alert" className="mt-3 text-xs font-medium text-red-700">
                      {qrScanError}
                    </p>
                  ) : null}
                </div>

                {/* Manual fallback */}
                <form onSubmit={handleLookupById} className="space-y-2">
                  <Label htmlFor="qr-manual-fallback">
                    Manual QR / Verification ID Fallback
                  </Label>
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <Input
                      id="qr-manual-fallback"
                      value={verificationIdInput}
                      onChange={(e) => setVerificationIdInput(e.target.value)}
                      placeholder="Paste QR URL or Verification ID"
                    />
                    <Button type="submit" variant="outline">
                      Verify ID
                    </Button>
                  </div>
                </form>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Results */}
        {result ? (
          <div className="mt-8">
            <VerificationResultPanel result={result} />
          </div>
        ) : (
          <Card className="mt-8">
            <CardHeader>
              <CardTitle className="text-base">What Public Verification Shows</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 text-sm text-charcoal/75 sm:grid-cols-3">
              <div>
                <p className="font-semibold text-navy">Zero Patient PII</p>
                <p className="mt-1 text-xs">
                  Patient names, diagnoses, and private clinical values are never exposed
                  on the public verifier.
                </p>
              </div>
              <div>
                <p className="font-semibold text-navy">Lifecycle Status</p>
                <p className="mt-1 text-xs">
                  Immediately highlights revoked or superseded reports before decisions
                  are made.
                </p>
              </div>
              <div>
                <p className="font-semibold text-navy">Integrity vs. Clinical Scope</p>
                <p className="mt-1 text-xs">
                  Verifies file integrity and issuer authorization, never clinical
                  accuracy.
                </p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </PublicLayout>
  );
}
