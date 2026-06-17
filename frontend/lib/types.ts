export type JobType = "image" | "video";

export type JobStatus =
  | "queued"
  | "detecting"
  | "processing"
  | "enhancing"
  | "rendering"
  | "completed"
  | "failed"
  | "cancelled";

export type AssetKind = "source" | "target" | "output" | "thumbnail";

export interface User {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  plan: string;
  is_active: boolean;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface DetectedFace {
  index: number;
  bbox: [number, number, number, number] | number[];
  det_score: number;
  age?: number | null;
  gender?: string | null;
  landmarks?: number[][] | null;
  thumbnail_url?: string | null;
}

export interface MediaAsset {
  id: string;
  kind: AssetKind;
  filename: string;
  mime_type: string;
  size_bytes: number;
  width: number | null;
  height: number | null;
  duration_seconds: number | null;
  url: string | null;
  faces: { faces: DetectedFace[]; count: number } | null;
  created_at: string;
}

export interface Project {
  id: string;
  name: string;
  description: string | null;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
  job_count: number;
}

export interface SwapOptions {
  enhance: boolean;
  restore_face: boolean;
  blend: number;
  upscale: number;
  output_resolution: "source" | "720p" | "1080p" | "2160p";
  preserve_expression: boolean;
  temporal_smoothing: boolean;
  similarity_threshold: number;
}

export interface JobLog {
  level: string;
  message: string;
  created_at: string;
}

export interface Job {
  id: string;
  type: JobType;
  status: JobStatus;
  project_id: string | null;
  source_asset_id: string;
  target_asset_id: string;
  output_asset_id: string | null;
  target_face_indices: number[] | null;
  options: Record<string, unknown> | null;
  progress: number;
  stage_message: string | null;
  error: string | null;
  quality_score: number | null;
  confidence: number | null;
  metrics: Record<string, number> | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
}

export interface JobDetail extends Job {
  logs: JobLog[];
  source: MediaAsset | null;
  target: MediaAsset | null;
  output: MediaAsset | null;
}
