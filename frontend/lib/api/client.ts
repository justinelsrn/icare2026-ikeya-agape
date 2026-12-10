import { API_BASE_URL } from "./config";
import type {
  AdviseRequest,
  AdviseResponse,
  BoundariesTopology,
  EvaluateResponse,
  HealthResponse,
  ImpactMonitoring,
  LguFloodMap,
  LguHeader,
  LguSummary,
  MapMetricResponse,
  MetricInfo,
  MonitorResponse,
  PeerComparison,
  Policy,
  ProjectPoints,
} from "./types";

/** Raised for non-2xx responses so callers can show the backend's error message. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type QueryValue = string | number | boolean | null | undefined;
type RequestOptions = Omit<RequestInit, "body"> & { query?: Record<string, QueryValue>; json?: unknown };

function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const url = new URL(`${API_BASE_URL}${path}`);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value != null && value !== "") url.searchParams.set(key, String(value));
  }
  return url.toString();
}

/** FastAPI sends `detail` as a string for our errors and as a list for request-validation errors. */
function errorMessage(detail: unknown, fallback: string): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((d) => d?.msg ?? String(d)).join("; ");
  return fallback;
}

async function request<T>(path: string, { query, json, headers, ...init }: RequestOptions = {}): Promise<T> {
  const response = await fetch(buildUrl(path, query), {
    ...init,
    body: json === undefined ? undefined : JSON.stringify(json),
    headers: { Accept: "application/json", ...(json === undefined ? {} : { "Content-Type": "application/json" }), ...headers },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new ApiError(response.status, errorMessage(body?.detail, response.statusText || `HTTP ${response.status}`));
  }
  return response.json() as Promise<T>;
}

const encode = encodeURIComponent;

/** One typed function per backend endpoint. `init` passes through to fetch (e.g. an AbortSignal). */
export const api = {
  health: (init?: RequestInit) => request<HealthResponse>("/health", init),

  /* LGUs */
  searchLgus: (params: { q?: string; province?: string; limit?: number }, init?: RequestInit) =>
    request<LguSummary[]>("/lgus", { ...init, query: params }),
  lgu: (psgc: string, init?: RequestInit) => request<LguHeader>(`/lgus/${encode(psgc)}`, init),
  monitor: (psgc: string, year?: number | null, init?: RequestInit) =>
    request<MonitorResponse>(`/lgus/${encode(psgc)}/monitor`, { ...init, query: { year } }),
  evaluate: (psgc: string, init?: RequestInit) => request<EvaluateResponse>(`/lgus/${encode(psgc)}/evaluate`, init),
  impactMonitoring: (psgc: string, init?: RequestInit) =>
    request<ImpactMonitoring>(`/lgus/${encode(psgc)}/impact-monitoring`, init),
  floodMap: (psgc: string, init?: RequestInit) => request<LguFloodMap>(`/lgus/${encode(psgc)}/flood-map`, init),

  /* Map */
  mapMetrics: (init?: RequestInit) => request<MetricInfo[]>("/map/metrics", init),
  mapMetric: (metric: string, year?: number | null, init?: RequestInit) =>
    request<MapMetricResponse>(`/map/metrics/${encode(metric)}`, { ...init, query: { year } }),
  boundaries: (init?: RequestInit) => request<BoundariesTopology>("/map/boundaries", init),
  // no-cache: revalidate (ETag) so a browser holding an older copy picks up new fields.
  projectPoints: (init?: RequestInit) => request<ProjectPoints>("/map/projects", { cache: "no-cache", ...init }),

  /* Advise and reference data */
  advise: (body: AdviseRequest, init?: RequestInit) => request<AdviseResponse>("/advise", { ...init, method: "POST", json: body }),
  policy: (init?: RequestInit) => request<Policy>("/policy", init),
  benchmarks: (params: { level?: PeerComparison["level"]; area?: string }, init?: RequestInit) =>
    request<PeerComparison[]>("/benchmarks", { ...init, query: params }),
};
