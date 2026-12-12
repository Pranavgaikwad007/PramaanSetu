import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Building2,
  Database,
  FlaskConical,
  Lock,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
  Users,
} from "lucide-react";
import { Link } from "react-router";
import { useDevPreview } from "@/app/useDevPreview";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { ApiRequestError, BackendIntegrationPendingError } from "@/services/apiClient";
import { fetchBackendHealth, fetchBackendReadiness } from "@/services/health";

const DEV_PORTAL_CARDS = [
  {
    title: "Patient Portal (Dev Fixture)",
    description:
      "Preview personal medical vault, report verification QR, sharing grants, and consent approvals.",
    dashboardTo: "/patient/dashboard",
    loginTo: "/patient/login",
    icon: Users,
  },
  {
    title: "Doctor Portal (Dev Fixture)",
    description:
      "Preview patient access request workflow, active consent windows, and authorized report view.",
    dashboardTo: "/doctor/dashboard",
    loginTo: "/doctor/login",
    icon: Stethoscope,
  },
  {
    title: "Hospital & Lab Portal (Dev Fixture)",
    description:
      "Preview 6-step report issuance, patient association, blockchain fixture monitor, and team management.",
    dashboardTo: "/institution/dashboard",
    loginTo: "/institution/login",
    icon: Building2,
  },
  {
    title: "Super Admin Portal (Dev Fixture)",
    description:
      "Preview institution approval queue, metadata-only report monitor, audit logs, and security events.",
    dashboardTo: "/admin/dashboard",
    loginTo: "/admin/login",
    icon: ShieldCheck,
  },
] as const;

export function DevPortalsPage() {
  const { isDevPreviewAllowed } = useDevPreview();

  const healthQuery = useQuery({
    queryKey: ["backend-health"],
    queryFn: fetchBackendHealth,
    enabled: isDevPreviewAllowed,
    retry: false,
  });

  const readinessQuery = useQuery({
    queryKey: ["backend-readiness"],
    queryFn: fetchBackendReadiness,
    enabled: isDevPreviewAllowed,
    retry: false,
  });

  if (!isDevPreviewAllowed) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-lg px-4 py-20 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-periwinkle/35 text-navy">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-navy">
            Route Unavailable
          </h1>
          <p className="mt-2 text-sm text-charcoal/75">
            Development portal previews are strictly disabled in production builds.
          </p>
          <Link to="/" className="mt-6 inline-block">
            <Button variant="primary">Return Home</Button>
          </Link>
        </div>
      </PublicLayout>
    );
  }

  const dbCheck = readinessQuery.data?.checks?.database;
  const isDbReady = readinessQuery.data?.status === "ready" && dbCheck?.status === "ok";
  const readinessErrorMessage =
    readinessQuery.error instanceof BackendIntegrationPendingError ||
    readinessQuery.error instanceof ApiRequestError
      ? readinessQuery.error.message
      : readinessQuery.error instanceof Error
        ? readinessQuery.error.message
        : null;

  return (
    <PublicLayout atmosphericBg>
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="flex items-center gap-2 font-bold">
            <FlaskConical className="h-4 w-4 text-amber-800" aria-hidden="true" />
            Development-Only Portal Preview Directory
          </p>
          <p className="mt-1 text-xs leading-relaxed">
            This route exists exclusively in Vite development mode so engineers can
            inspect independent portal UIs using synthetic fixture data prior to Phase 3
            Supabase authentication. It is disabled in production builds and never
            represents real authentication.
          </p>
        </div>

        {/* Live Local Backend & Supabase Database Connectivity Card */}
        <Card className="mt-6 border-navy/10 bg-white/95">
          <CardContent className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-periwinkle/35 text-navy">
                  <Activity className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-navy">
                    Local Backend & PostgreSQL Readiness
                  </h2>
                  <p className="text-xs text-charcoal/70">
                    Queries <code>/api/v1/health</code> and <code>/api/v1/ready</code>{" "}
                    (live <code>SELECT 1</code> probe).
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  void healthQuery.refetch();
                  void readinessQuery.refetch();
                }}
                disabled={healthQuery.isFetching || readinessQuery.isFetching}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Refresh Status
              </Button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-navy/10 bg-cloud/70 p-3 text-xs">
                <p className="font-semibold text-navy">FastAPI Service Liveness</p>
                {healthQuery.isLoading ? (
                  <p className="mt-1 text-charcoal/70">Checking backend liveness...</p>
                ) : healthQuery.isError ? (
                  <p className="mt-1 flex items-center gap-1.5 text-red-700">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    Backend liveness unavailable. Ensure FastAPI is running on port 8000.
                  </p>
                ) : (
                  <p className="mt-1 text-teal font-medium">
                    Connected: {healthQuery.data?.service} v{healthQuery.data?.version} (
                    {healthQuery.data?.environment})
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-navy/10 bg-cloud/70 p-3 text-xs">
                <p className="flex items-center gap-1.5 font-semibold text-navy">
                  <Database className="h-3.5 w-3.5" aria-hidden="true" />
                  PostgreSQL Database Readiness
                </p>
                {readinessQuery.isLoading ? (
                  <p className="mt-1 text-charcoal/70">Executing database check...</p>
                ) : readinessErrorMessage ? (
                  <p className="mt-1 flex items-center gap-1.5 text-red-700">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {readinessErrorMessage}
                  </p>
                ) : isDbReady ? (
                  <p className="mt-1 text-teal font-medium">
                    Ready ({dbCheck?.latency_ms ?? "?"} ms •{" "}
                    {dbCheck?.tls_status ?? "tls"})
                  </p>
                ) : (
                  <p className="mt-1 flex items-center gap-1.5 text-amber-800">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    Database unavailable: {dbCheck?.detail ?? "Probe returned non-ready."}
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <h1 className="mt-8 font-display text-3xl font-bold text-navy">
          Development Portal Previews
        </h1>
        <p className="mt-2 text-sm text-charcoal/75">
          Each portal opens an isolated workspace with synthetic fixture records.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
          {DEV_PORTAL_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <Card key={card.title}>
                <CardContent className="p-6">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-periwinkle/40 text-royal">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h2 className="font-display text-lg font-bold text-navy">
                      {card.title}
                    </h2>
                  </div>
                  <p className="mt-3 text-sm text-charcoal/75">{card.description}</p>
                  <div className="mt-5 flex flex-wrap gap-2.5">
                    <Link to={card.dashboardTo}>
                      <Button variant="primary" size="sm">
                        Open Dashboard Preview
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </Link>
                    <Link to={card.loginTo}>
                      <Button variant="outline" size="sm">
                        View Login Page
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </PublicLayout>
  );
}
