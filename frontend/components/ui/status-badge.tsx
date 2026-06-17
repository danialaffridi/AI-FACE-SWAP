import { cn } from "@/lib/utils";
import type { JobStatus } from "@/lib/types";

const config: Record<
  JobStatus,
  { label: string; className: string; dot: string }
> = {
  queued: { label: "Queued", className: "bg-ink-100 text-ink-600", dot: "bg-ink-400" },
  detecting: { label: "Detecting", className: "bg-accent-50 text-accent-700", dot: "bg-accent-500" },
  processing: { label: "Processing", className: "bg-accent-50 text-accent-700", dot: "bg-accent-500 animate-pulse" },
  enhancing: { label: "Enhancing", className: "bg-accent-50 text-accent-700", dot: "bg-accent-500 animate-pulse" },
  rendering: { label: "Rendering", className: "bg-accent-50 text-accent-700", dot: "bg-accent-500 animate-pulse" },
  completed: { label: "Completed", className: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
  failed: { label: "Failed", className: "bg-red-50 text-red-700", dot: "bg-red-500" },
  cancelled: { label: "Cancelled", className: "bg-ink-100 text-ink-500", dot: "bg-ink-400" },
};

export function StatusBadge({ status }: { status: JobStatus }) {
  const c = config[status];
  return (
    <span className={cn("badge", c.className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", c.dot)} />
      {c.label}
    </span>
  );
}
