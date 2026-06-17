import type {
  AuthResponse,
  DetectedFace,
  Job,
  JobDetail,
  JobType,
  MediaAsset,
  Project,
  SwapOptions,
  User,
} from "./types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const PREFIX = "/api/v1";

const TOKEN_KEY = "faceforge_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (!(options.body instanceof FormData) && options.body) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE}${PREFIX}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let detail = res.statusText;
    try {
      const data = await res.json();
      detail = data.detail || detail;
    } catch {
      /* ignore */
    }
    throw new ApiError(res.status, detail);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

/** Build an authenticated direct file URL for <img>/<video> elements. */
export function fileUrl(asset?: MediaAsset | null): string | undefined {
  if (!asset) return undefined;
  return assetFileUrl(asset.id);
}

/** Authenticated file URL from a raw asset id (for downloads/thumbnails). */
export function assetFileUrl(assetId?: string | null): string | undefined {
  if (!assetId) return undefined;
  const token = getToken();
  return `${API_BASE}${PREFIX}/media/${assetId}/file${
    token ? `?token=${token}` : ""
  }`;
}

export const api = {
  // ─── Auth ───────────────────────────────────────────
  async register(
    email: string,
    password: string,
    full_name?: string,
  ): Promise<AuthResponse> {
    return request("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, full_name }),
    });
  },

  async login(email: string, password: string): Promise<AuthResponse> {
    const form = new URLSearchParams();
    form.set("username", email);
    form.set("password", password);
    const res = await fetch(`${API_BASE}${PREFIX}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new ApiError(res.status, data.detail || "Login failed");
    }
    return res.json();
  },

  me(): Promise<User> {
    return request("/auth/me");
  },

  updateProfile(payload: Partial<Pick<User, "full_name" | "avatar_url">>) {
    return request<User>("/users/me", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  // ─── Media ──────────────────────────────────────────
  async upload(
    file: File,
    kind: "source" | "target",
  ): Promise<MediaAsset> {
    const form = new FormData();
    form.append("file", file);
    return request(`/media/upload?kind=${kind}`, {
      method: "POST",
      body: form,
    });
  },

  listMedia(): Promise<MediaAsset[]> {
    return request("/media");
  },

  detectFaces(assetId: string): Promise<DetectedFace[]> {
    return request(`/media/${assetId}/detect`, { method: "POST" });
  },

  // ─── Projects ───────────────────────────────────────
  listProjects(): Promise<Project[]> {
    return request("/projects");
  },

  createProject(name: string, description?: string): Promise<Project> {
    return request("/projects", {
      method: "POST",
      body: JSON.stringify({ name, description }),
    });
  },

  deleteProject(id: string): Promise<void> {
    return request(`/projects/${id}`, { method: "DELETE" });
  },

  // ─── Jobs ───────────────────────────────────────────
  createJob(payload: {
    type: JobType;
    source_asset_id: string;
    target_asset_id: string;
    target_face_indices: number[];
    project_id?: string | null;
    options: SwapOptions;
  }): Promise<Job> {
    return request("/jobs", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  listJobs(): Promise<Job[]> {
    return request("/jobs");
  },

  getJob(id: string): Promise<JobDetail> {
    return request(`/jobs/${id}`);
  },

  cancelJob(id: string): Promise<Job> {
    return request(`/jobs/${id}/cancel`, { method: "POST" });
  },

  deleteJob(id: string): Promise<void> {
    return request(`/jobs/${id}`, { method: "DELETE" });
  },

  streamUrl(id: string): string {
    const token = getToken();
    return `${API_BASE}${PREFIX}/jobs/${id}/stream${
      token ? `?token=${token}` : ""
    }`;
  },
};

export { ApiError, API_BASE, PREFIX };
