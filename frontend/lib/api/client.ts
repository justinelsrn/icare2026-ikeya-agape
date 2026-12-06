import { API_BASE_URL } from "./config";
import type { HealthResponse } from "./types";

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

function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const url = new URL(`${API_BASE_URL}${path}`);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value != null) url.searchParams.set(key, String(value));
  }
  return url.toString();
}

async function request<T>(path: string, init: RequestInit & { query?: Record<string, QueryValue> } = {}): Promise<T> {
  const { query, headers, ...rest } = init;
  const response = await fetch(buildUrl(path, query), {
    ...rest,
    headers: { Accept: "application/json", ...(rest.body ? { "Content-Type": "application/json" } : {}), ...headers },
  });
  if (!response.ok) {
    // FastAPI puts the message in `detail`; fall back to the status text.
    const body = await response.json().catch(() => null);
    throw new ApiError(response.status, body?.detail ?? response.statusText);
  }
  return response.json() as Promise<T>;
}

/** One typed function per endpoint; P2 adds monitor, evaluate, advise, interventions, map metrics. */
export const api = {
  health: (init?: RequestInit) => request<HealthResponse>("/health", init),
};
