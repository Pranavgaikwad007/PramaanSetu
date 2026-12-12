import type { ReactNode } from "react";
import { Lock } from "lucide-react";
import { Link } from "react-router";
import { useDevPreview } from "@/app/useDevPreview";
import type { PortalKey } from "@/components/layout/portalNav";
import { Button } from "@/components/ui/Button";

export function AuthenticationRequiredView({ portal }: { portal: PortalKey }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-cloud p-6">
      <div className="max-w-md rounded-3xl border border-navy/10 bg-white p-8 text-center shadow-lg">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-periwinkle/35 text-navy">
          <Lock className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 font-display text-2xl font-bold text-navy">
          Authentication Required
        </h1>
        <p className="mt-2 text-sm text-charcoal/75">
          Development portal preview is disabled in production builds. Server-side
          Supabase authentication is scheduled for Phase 3.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to={`/${portal}/login`}>
            <Button variant="primary">Sign In</Button>
          </Link>
          <Link to="/">
            <Button variant="outline">Back to Home</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

export function ProtectedPortalRoute({
  portal,
  children,
}: {
  portal: PortalKey;
  children: ReactNode;
}) {
  const { isDevPreviewAllowed } = useDevPreview();
  if (!isDevPreviewAllowed) {
    return <AuthenticationRequiredView portal={portal} />;
  }
  return <>{children}</>;
}
