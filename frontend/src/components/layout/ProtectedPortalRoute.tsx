import type { ReactNode } from "react";
import { Lock } from "lucide-react";
import { Link, Navigate } from "react-router";
import { useOptionalAuth } from "@/app/useAuth";
import type { PortalKey } from "@/components/layout/portalNav";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/States";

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
          Sign in with your verified PramaanSetu credentials to access the {portal}{" "}
          workspace. Development preview bypasses remain disabled.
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
  const auth = useOptionalAuth();

  if (auth?.isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-8">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!auth?.user) {
    return <AuthenticationRequiredView portal={portal} />;
  }

  if (auth.user.portal !== portal) {
    return <Navigate to={auth.user.redirect_path} replace />;
  }

  return <>{children}</>;
}
