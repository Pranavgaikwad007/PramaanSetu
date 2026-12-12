import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/Card";
import { cn } from "@/lib/utils";

export function SummaryCard({
  label,
  value,
  hint,
  icon,
  tone = "royal",
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: ReactNode;
  tone?: "royal" | "teal" | "navy" | "amber" | "crimson";
}) {
  const toneClasses = {
    royal: "bg-periwinkle/35 text-royal",
    teal: "bg-[var(--color-success-bg)] text-teal",
    navy: "bg-navy/10 text-navy",
    amber: "bg-[var(--color-warning-bg)] text-[var(--color-warning-fg)]",
    crimson: "bg-[var(--color-danger-bg)] text-[var(--color-danger-fg)]",
  }[tone];

  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-charcoal/60">
              {label}
            </p>
            <p className="mt-2 font-display text-2xl font-bold text-navy tabular-nums sm:text-3xl">
              {value}
            </p>
            {hint ? <p className="mt-1 text-xs text-charcoal/65">{hint}</p> : null}
          </div>
          <div
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-full",
              toneClasses,
            )}
          >
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
