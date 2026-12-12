import { Link } from "react-router";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  variant?: "full" | "compact" | "mark";
  to?: string;
  className?: string;
  collapsed?: boolean;
}

export function BrandLogo({
  variant = "compact",
  to = "/",
  className,
  collapsed = false,
}: BrandLogoProps) {
  const content =
    variant === "full" ? (
      <img
        src="/brand/pramaansetu-logo-full.png"
        alt="PramaanSetu — Verify • Share • Trust in Healthcare"
        className={cn("h-14 w-auto object-contain sm:h-16", className)}
      />
    ) : (
      <span className={cn("inline-flex items-center gap-2.5", className)}>
        <img
          src="/brand/pramaansetu-mark.png"
          alt="PramaanSetu emblem"
          className="h-9 w-9 shrink-0 object-contain"
        />
        {!collapsed && variant === "compact" ? (
          <span className="flex flex-col leading-none">
            <span className="font-display text-lg font-bold tracking-tight">
              <span className="text-navy">Pramaan</span>
              <span className="text-teal">Setu</span>
            </span>
            <span className="mt-0.5 text-[10px] font-medium tracking-wide text-charcoal/65">
              Verify • Share • Trust
            </span>
          </span>
        ) : null}
      </span>
    );

  if (!to) return content;

  return (
    <Link
      to={to}
      className="inline-flex items-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-royal"
      aria-label="PramaanSetu home"
    >
      {content}
    </Link>
  );
}
