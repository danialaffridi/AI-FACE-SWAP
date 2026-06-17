"use client";

import { api, assetFileUrl } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Download,
  Film,
  ImageIcon,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import Link from "next/link";

export default function HistoryPage() {
  const qc = useQueryClient();
  const { data: jobs = [], isLoading } = useQuery({
    queryKey: ["jobs"],
    queryFn: api.listJobs,
  });

  const del = useMutation({
    mutationFn: (id: string) => api.deleteJob(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["jobs"] }),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-950">
            History
          </h1>
          <p className="mt-1 text-sm text-ink-500">
            All your previous projects, downloads and logs.
          </p>
        </div>
        <Link href="/editor">
          <Button variant="accent">
            <Plus className="h-4 w-4" /> New swap
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-ink-300" />
        </div>
      ) : jobs.length === 0 ? (
        <div className="card flex flex-col items-center justify-center p-16 text-center">
          <p className="font-medium text-ink-800">No history yet</p>
          <p className="mt-1 text-sm text-ink-500">
            Your finished and in-progress swaps will appear here.
          </p>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-ink-200 text-left text-xs uppercase tracking-wide text-ink-400">
                <th className="px-5 py-3 font-medium">Project</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Quality</th>
                <th className="px-5 py-3 font-medium">Created</th>
                <th className="px-5 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((job) => (
                <tr
                  key={job.id}
                  className="border-b border-ink-100 last:border-0 hover:bg-ink-50/60"
                >
                  <td className="px-5 py-3">
                    <Link
                      href={`/editor/${job.id}`}
                      className="flex items-center gap-3"
                    >
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink-100 text-ink-400">
                        {job.type === "video" ? (
                          <Film className="h-4 w-4" />
                        ) : (
                          <ImageIcon className="h-4 w-4" />
                        )}
                      </span>
                      <span className="font-medium text-ink-800">
                        {job.type === "video" ? "Video swap" : "Image swap"}
                      </span>
                    </Link>
                  </td>
                  <td className="px-5 py-3">
                    <StatusBadge status={job.status} />
                  </td>
                  <td className="px-5 py-3 tabular-nums text-ink-600">
                    {job.quality_score != null
                      ? job.quality_score.toFixed(0)
                      : "—"}
                  </td>
                  <td className="px-5 py-3 text-ink-500">
                    {formatDate(job.created_at)}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-1">
                      {job.status === "completed" && job.output_asset_id && (
                        <a
                          href={assetFileUrl(job.output_asset_id)}
                          download
                          className="rounded-lg p-2 text-ink-500 hover:bg-ink-100 hover:text-ink-800"
                          title="Download"
                        >
                          <Download className="h-4 w-4" />
                        </a>
                      )}
                      <button
                        onClick={() => del.mutate(job.id)}
                        className="rounded-lg p-2 text-ink-400 hover:bg-red-50 hover:text-red-600"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
