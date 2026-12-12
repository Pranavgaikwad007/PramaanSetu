import { Clock } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { formatDateTime } from "@/lib/fileValidation";

export interface TimelineItem {
  id: string;
  title: string;
  detail: string;
  timestamp: string;
  status?: string;
}

export function ActivityTimeline({ items }: { items: TimelineItem[] }) {
  return (
    <ol className="relative space-y-5 border-l border-navy/15 pl-5">
      {items.map((item) => (
        <li key={item.id} className="relative">
          <span
            className="absolute -left-[25px] top-1 flex h-3 w-3 rounded-full border-2 border-white bg-royal"
            aria-hidden="true"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-navy">{item.title}</p>
            {item.status ? <StatusBadge status={item.status} /> : null}
          </div>
          <p className="mt-1 text-xs text-charcoal/75">{item.detail}</p>
          <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-charcoal/55">
            <Clock className="h-3 w-3" aria-hidden="true" />
            {formatDateTime(item.timestamp)}
          </p>
        </li>
      ))}
    </ol>
  );
}
