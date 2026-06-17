"use client";

import { useEffect, useState } from "react";
import { api } from "./api";
import type { JobStatus } from "./types";

export interface ProgressEvent {
  job_id: string;
  progress: number;
  stage: string;
  status: JobStatus;
  error?: string;
}

const terminal: JobStatus[] = ["completed", "failed", "cancelled"];

export function useJobStream(
  jobId: string,
  enabled: boolean,
  onDone?: () => void,
) {
  const [progress, setProgress] = useState<ProgressEvent | null>(null);

  useEffect(() => {
    if (!enabled || !jobId) return;
    const source = new EventSource(api.streamUrl(jobId));

    source.addEventListener("progress", (e) => {
      try {
        const data = JSON.parse((e as MessageEvent).data) as ProgressEvent;
        setProgress(data);
        if (terminal.includes(data.status)) {
          source.close();
          onDone?.();
        }
      } catch {
        /* ignore malformed frames */
      }
    });

    source.onerror = () => source.close();
    return () => source.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobId, enabled]);

  return progress;
}
