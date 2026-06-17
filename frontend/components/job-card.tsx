"use client";

import { assetFileUrl } from "@/lib/api";
import type { Job } from "@/lib/types";
import { cn, relativeTime } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/status-badge";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Film, ImageIcon } from "lucide-react";
import Link from "next/link";

const activeStatuses = ["queued", "detecting", "processing", "enhancing", "rendering"];

export function JobCard({ job }: { job: Job }) {
  const isActive = activeStatuses.includes(job.status);
  const thumb =
    job.output_asset_id && job.status === "completed" && job.type === "image"
      ? assetFileUrl(job.output_asset_id)
      : null;

  return (
    <Link
      href={`/editor/${job.id}`}
      className="card group flex gap-4 p-4 transition hover:shadow-card"
    >
      <div
        className={cn(
          "flex h-16 w-16 flex-none items-center justify-center overflow-hidden rounded-lg bg-ink-100 text-ink-400",
        )}
      >
        {thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt="" className="h-full w-full object-cover" />
        ) : job.type === "video" ? (
          <Film className="h-6 w-6" />
        ) : (
          <ImageIcon className="h-6 w-6" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-sm font-medium text-ink-800">
            {job.type === "video" ? "Video swap" : "Image swap"}
          </span>
          <StatusBadge status={job.status} />
        </div>

        <p className="mt-0.5 text-xs text-ink-400">
          {relativeTime(job.created_at)}
        </p>

        {isActive ? (
          <div className="mt-3">
            <ProgressBar value={job.progress} showLabel />
            <p className="mt-1 truncate text-xs text-ink-400">
              {job.stage_message || "Working…"}
            </p>
          </div>
        ) : job.status === "completed" ? (
          <div className="mt-2 flex items-center gap-4 text-xs text-ink-500">
            <span>
              Quality{" "}
              <span className="font-semibold text-ink-800">
                {job.quality_score?.toFixed(0) ?? "—"}
              </span>
            </span>
            <span>
              Confidence{" "}
              <span className="font-semibold text-ink-800">
                {job.confidence != null
                  ? `${(job.confidence * 100).toFixed(0)}%`
                  : "—"}
              </span>
            </span>
          </div>
        ) : job.status === "failed" ? (
          <p className="mt-2 truncate text-xs text-red-500">{job.error}</p>
        ) : null}
      </div>
    </Link>
  );
}
