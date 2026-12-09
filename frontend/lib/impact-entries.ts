"use client";

/* What planners record about each flood-control work (impact monitoring section). Kept in this browser's
   localStorage, one item per LGU (agape:impact:<psgc>) holding contract ID -> entry; never sent to the API. */

import { useSyncExternalStore } from "react";

export const IMPACT_RATINGS = {
  not_assessed: "Not yet assessed",
  effective: "Effective",
  partly_effective: "Partly effective",
  not_effective: "Not effective",
} as const;

export type ImpactRating = keyof typeof IMPACT_RATINGS;

export type ImpactEntry = {
  familiesBefore: string;
  familiesAfter: string;
  floodEvents: string;
  rating: ImpactRating;
  /** Link to, or reference number of, the LGU's own assessment. */
  reference: string;
};

export const EMPTY_ENTRY: ImpactEntry = {
  familiesBefore: "",
  familiesAfter: "",
  floodEvents: "",
  rating: "not_assessed",
  reference: "",
};

type Entries = Record<string, ImpactEntry>;

const KEY_PREFIX = "agape:impact:";
const NO_ENTRIES: Entries = {};

// Parsed copy per LGU: gives React a stable snapshot, and still works where the browser blocks storage.
const cache = new Map<string, Entries>();
const listeners = new Set<() => void>();

function load(psgc: string): Entries {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY_PREFIX + psgc) ?? "{}");
    if (!saved || typeof saved !== "object") return NO_ENTRIES;
    return Object.fromEntries(Object.entries(saved).map(([id, entry]) => [id, { ...EMPTY_ENTRY, ...entry }]));
  } catch {
    return NO_ENTRIES;
  }
}

function read(psgc: string): Entries {
  const entries = cache.get(psgc) ?? load(psgc);
  cache.set(psgc, entries);
  return entries;
}

function write(psgc: string, entries: Entries) {
  cache.set(psgc, entries);
  try {
    localStorage.setItem(KEY_PREFIX + psgc, JSON.stringify(entries));
  } catch {
    // Storage full or blocked: the entries last until the page is closed.
  }
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void) {
  // Another tab saved entries (e.g. the plan panel while the advisory is open).
  const onStorage = (event: StorageEvent) => {
    if (event.key?.startsWith(KEY_PREFIX)) cache.delete(event.key.slice(KEY_PREFIX.length));
    else if (event.key === null) cache.clear();
    else return;
    notify();
  };
  listeners.add(notify);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", onStorage);
  };
}

/** The planner entries for one LGU, and a setter for part of one entry. */
export function useImpactEntries(psgc: string) {
  const entries = useSyncExternalStore(
    subscribe,
    () => read(psgc),
    () => NO_ENTRIES,
  );
  const update = (contractId: string, change: Partial<ImpactEntry>) => {
    const saved = read(psgc);
    write(psgc, { ...saved, [contractId]: { ...(saved[contractId] ?? EMPTY_ENTRY), ...change } });
  };
  return { entries, update };
}
