"use client";

import { useCallback } from "react";
import { useSearchParams } from "next/navigation";

/** Map state that lives in the URL (?lgu=&metric=&year=) so any view can be shared as a link. */
export type ExplorerParams = {
  lgu: string | null;
  metric: string | null;
  year: number | null;
};

const PSGC_PATTERN = /^\d{10}$/;

function parseYear(raw: string | null): number | null {
  const year = raw ? Number.parseInt(raw, 10) : NaN;
  return Number.isFinite(year) ? year : null;
}

/**
 * Reads the explorer params and returns setters that write them with the native History API, which
 * Next.js syncs into `useSearchParams` without a server round trip. Selecting an LGU pushes a history
 * entry (Back closes the panel); metric and year changes replace the current one.
 */
export function useExplorerParams() {
  const searchParams = useSearchParams();
  const lgu = searchParams.get("lgu");
  const params: ExplorerParams = {
    lgu: lgu && PSGC_PATTERN.test(lgu) ? lgu : null,
    metric: searchParams.get("metric"),
    year: parseYear(searchParams.get("year")),
  };

  const update = useCallback((patch: Partial<ExplorerParams>, mode: "push" | "replace") => {
    const next = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(patch)) {
      if (value == null) next.delete(key);
      else next.set(key, String(value));
    }
    const query = next.toString();
    const url = `${window.location.pathname}${query ? `?${query}` : ""}`;
    if (mode === "push") window.history.pushState(null, "", url);
    else window.history.replaceState(null, "", url);
  }, []);

  const selectLgu = useCallback((psgc: string | null) => update({ lgu: psgc }, "push"), [update]);
  const setMetric = useCallback((metric: string, year: number | null) => update({ metric, year }, "replace"), [update]);
  const setYear = useCallback((year: number) => update({ year }, "replace"), [update]);

  return { params, selectLgu, setMetric, setYear };
}
