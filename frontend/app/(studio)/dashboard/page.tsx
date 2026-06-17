"use client";

import { api } from "@/lib/api";
import { useAuth } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { JobCard } from "@/components/job-card";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  CheckCircle2,
  Clock,
  Plus,
  Wand2,
} from "lucide-react";
import Link from "next/link";

const activeStatuses = ["queued", "detecting", "processing", "enhancing", "rendering"];

export default function DashboardPage() {
  const { user } = useAuth();
  const { data: jobs = [], isLoading } = useQuery({
    queryKey: ["jobs"],
    queryFn: api.listJobs,
    refetchInterval: (q) => {
      const data = q.state.data;
      const hasActive = data?.some((j) => activeStatuses.includes(j.status));
      return hasActive ? 2500 : false;
    },
  });

  const active = jobs.filter((j) => activeStatuses.includes(j.status));
  const completed = jobs.filter((j) => j.status === "completed");
  const recent = jobs.slice(0, 6);

  const stats = [
    { label: "Total projects", value: jobs.length, icon: Activity },
    { label: "In progress", value: active.length, icon: Clock },
    { label: "Completed", value: completed.length, icon: CheckCircle2 },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-950">
            Welcome back{user?.full_name ? `, ${user.full_name.split(" ")[0]}` : ""}
          </h1>
          <p className="mt-1 text-sm text-ink-500">
            Start a new face swap or pick up where you left off.
          </p>
        </div>
        <Link href="/editor">
          <Button variant="accent">
            <Plus className="h-4 w-4" /> New swap
          </Button>
        </Link>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="card p-5">
            <div className="flex items-center justify-between">
              <span className="text-sm text-ink-500">{s.label}</span>
              <s.icon className="h-4 w-4 text-ink-300" />
            </div>
            <p className="mt-2 text-3xl font-semibold tabular-nums text-ink-950">
              {s.value}
            </p>
          </div>
        ))}
      </div>

      {/* Processing queue */}
      {active.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-400">
            Processing queue
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {active.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        </section>
      )}

      {/* Recent projects */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-400">
            Recent projects
          </h2>
          <Link
            href="/history"
            className="text-sm font-medium text-accent-600 hover:text-accent-700"
          >
            View all
          </Link>
        </div>

        {isLoading ? (
          <div className="grid gap-3 md:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="card h-28 shimmer rounded-xl" />
            ))}
          </div>
        ) : recent.length === 0 ? (
          <div className="card flex flex-col items-center justify-center p-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-ink-100">
              <Wand2 className="h-5 w-5 text-ink-400" />
            </div>
            <h3 className="mt-4 font-medium text-ink-800">No projects yet</h3>
            <p className="mt-1 max-w-xs text-sm text-ink-500">
              Create your first face swap to see it appear here.
            </p>
            <Link href="/editor" className="mt-5">
              <Button variant="primary">
                <Plus className="h-4 w-4" /> Create swap
              </Button>
            </Link>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {recent.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
