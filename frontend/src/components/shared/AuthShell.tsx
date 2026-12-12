import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { Link } from "react-router";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { Card, CardContent } from "@/components/ui/Card";

export function AuthShell({
  title,
  subtitle,
  children,
  wide = false,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#D4DCF0] via-[#E8EDF8] to-cloud px-4 py-10 sm:px-6">
      <div className="mx-auto flex max-w-6xl items-center justify-between pb-8">
        <BrandLogo variant="compact" to="/" />
        <Link
          to="/verify"
          className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-4 py-2 text-xs font-semibold text-navy shadow-xs hover:bg-white"
        >
          <ShieldCheck className="h-4 w-4 text-teal" aria-hidden="true" />
          Public Verifier
        </Link>
      </div>

      <div className={wide ? "mx-auto max-w-2xl" : "mx-auto max-w-md"}>
        <Card className="ps-glass-panel border-white bg-white/92">
          <CardContent className="p-6 sm:p-8">
            <h1 className="font-display text-2xl font-bold text-navy sm:text-3xl">
              {title}
            </h1>
            <p className="mt-1.5 text-sm text-charcoal/75">{subtitle}</p>
            <div className="mt-6">{children}</div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
