"use client";

import { useEffect, useState } from "react";

import { api, ApiError } from "@/lib/api/client";
import { StatusPill } from "@/components/ui";

type ConnectionState =
  | { kind: "checking" }
  | { kind: "online"; version: string; tables: number }
  | { kind: "offline"; reason: string };

/** Small connection indicator for the backend; doubles as the P0 frontend-to-backend check. */
export function ApiStatus() {
  const [state, setState] = useState<ConnectionState>({ kind: "checking" });

  useEffect(() => {
    const controller = new AbortController();
    api
      .health({ signal: controller.signal })
      .then((health) => setState({ kind: "online", version: health.version, tables: health.tables_loaded.length }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const reason = error instanceof ApiError ? `HTTP ${error.status}` : "unreachable";
        setState({ kind: "offline", reason });
      });
    return () => controller.abort();
  }, []);

  if (state.kind === "checking") return <StatusPill status="info">Connecting to API…</StatusPill>;
  if (state.kind === "offline") return <StatusPill status="below">API {state.reason}</StatusPill>;
  return (
    <StatusPill status="pass">
      API v{state.version} · {state.tables} tables
    </StatusPill>
  );
}
