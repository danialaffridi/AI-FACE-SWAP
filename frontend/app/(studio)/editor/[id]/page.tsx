"use client";

import { api, fileUrl } from "@/lib/api";
import { useJobStream } from "@/lib/use-job-stream";
import { cn, formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { StatusBadge } from "@/components/ui/status-badge";
import { BeforeAfter } from "@/components/before-after";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Download,
  Loader2,
  RotateCcw,
  Terminal,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";

const activeStatuses = ["queued", "detecting", "processing", "enhancing", "rendering"];

export default function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();

  const { data: job, isLoading } = useQuery({
    queryKey: ["job", id],
    queryFn: () => api.getJob(id),
    refetchInterval: (q) =>
      q.state.data && activeStatuses.includes(q.state.data.status) ? 2000 : false,
  });

  const isActive = job ? activeStatuses.includes(job.status) : false;

  const progress = useJobStream(id, isActive, () => {
    qc.invalidateQueries({ queryKey: ["job", id] });
    qc.invalidateQueries({ queryKey: ["jobs"] });
  });

  if (isLoading || !job) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-ink-300" />
      </div>
    );
  }

  const liveProgress = progress?.progress ?? job.progress;
  const liveStage = progress?.stage ?? job.stage_message;
  const isVideo = job.type === "video";
  const beforeUrl = fileUrl(job.target);
  const afterUrl = fileUrl(job.output);

  const cancel = async () => {
    await api.cancelJob(id);
    qc.invalidateQueries({ queryKey: ["job", id] });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/history"
          className="inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-ink-800"
        >
          <ArrowLeft className="h-4 w-4" /> Back to history
        </Link>
        <StatusBadge status={job.status} />
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-950">
            {isVideo ? "Video" : "Image"} face swap
          </h1>
          <p className="mt-1 text-sm text-ink-500">
            Created {formatDate(job.created_at)}
          </p>
        </div>
        <div className="flex gap-2">
          {isActive && (
            <Button variant="secondary" onClick={cancel}>
              <XCircle className="h-4 w-4" /> Cancel
            </Button>
          )}
          {job.status === "completed" && afterUrl && (
            <a href={afterUrl} download>
              <Button variant="accent">
                <Download className="h-4 w-4" /> Download HD
              </Button>
            </a>
          )}
          {(job.status === "failed" || job.status === "cancelled") && (
            <Link href="/editor">
              <Button variant="primary">
                <RotateCcw className="h-4 w-4" /> Start over
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Active progress */}
      {isActive && (
        <div className="card p-6">
          <div className="mb-3 flex items-center gap-2 text-sm font-medium text-ink-700">
            <Loader2 className="h-4 w-4 animate-spin text-accent-600" />
            {liveStage || "Processing…"}
          </div>
          <ProgressBar value={liveProgress} showLabel />
          <p className="mt-3 text-xs text-ink-400">
            You can leave this page — processing continues in the background.
          </p>
        </div>
      )}

      {/* Failed */}
      {job.status === "failed" && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-5">
          <div className="flex items-center gap-2 font-medium text-red-700">
            <XCircle className="h-4 w-4" /> Processing failed
          </div>
          <p className="mt-1 text-sm text-red-600">{job.error}</p>
        </div>
      )}

      {/* Result */}
      {job.status === "completed" && beforeUrl && afterUrl ? (
        <section className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-400">
            Before / after
          </h2>
          <BeforeAfter before={beforeUrl} after={afterUrl} isVideo={isVideo} />
        </section>
      ) : (
        !isActive &&
        beforeUrl && (
          <section className="space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-400">
              Target preview
            </h2>
            {isVideo ? (
              <video
                src={beforeUrl}
                controls
                className="w-full rounded-xl border border-ink-200"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={beforeUrl}
                alt="target"
                className="w-full rounded-xl border border-ink-200"
              />
            )}
          </section>
        )
      )}

      {/* Quality metrics */}
      {job.status === "completed" && (
        <section className="grid gap-4 sm:grid-cols-3">
          <MetricCard
            label="Quality score"
            value={job.quality_score?.toFixed(0) ?? "—"}
            suffix="/100"
          />
          <MetricCard
            label="Identity confidence"
            value={
              job.confidence != null
                ? (job.confidence * 100).toFixed(0)
                : "—"
            }
            suffix="%"
          />
          <MetricCard
            label="Sharpness"
            value={
              job.metrics?.sharpness != null
                ? Number(job.metrics.sharpness).toFixed(0)
                : "—"
            }
          />
        </section>
      )}

      {/* Logs */}
      {job.logs.length > 0 && (
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-ink-400">
            <Terminal className="h-4 w-4" /> Processing logs
          </h2>
          <div className="card max-h-64 overflow-auto p-4 font-mono text-xs">
            {job.logs.map((log, i) => (
              <div
                key={i}
                className={cn(
                  "flex gap-3 py-0.5",
                  log.level === "error" ? "text-red-600" : "text-ink-500",
                )}
              >
                <span className="flex-none text-ink-300">
                  {new Date(log.created_at).toLocaleTimeString()}
                </span>
                <span>{log.message}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function MetricCard({
  label,
  value,
  suffix,
}: {
  label: string;
  value: string;
  suffix?: string;
}) {
  return (
    <div className="card p-5">
      <p className="text-sm text-ink-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-ink-950">
        {value}
        {suffix && <span className="text-base text-ink-400">{suffix}</span>}
      </p>
    </div>
  );
}
