"use client";

import { SourceCaption } from "@/components/ui";
import type { ProjectPoints } from "@/lib/api/types";
import { PROJECT_OTHER_COLOR, PROJECT_TYPE_COLORS } from "@/lib/design/tokens";

const SOURCE = [{ label: "BetterGov flood control projects with DPWH coordinates (ICARE 2026 starter data)" }];

/** Projects shown for the map year, counted the same way the map filters them (program year up to `year`). */
function shownCount(points: ProjectPoints, year: number | null): number {
  if (year == null) return points.features.length;
  return points.features.filter((f) => (f.properties.year ?? 0) <= year).length;
}

/** Switch for the flood-control project layer, with its colour key and count once loaded. */
export function ProjectLayerToggle({
  on,
  onChange,
  points,
  loading,
  year,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  points: ProjectPoints | undefined;
  loading: boolean;
  year: number | null;
}) {
  const types = [...Object.entries(PROJECT_TYPE_COLORS), ["Other flood works", PROJECT_OTHER_COLOR] as const];
  return (
    <div className="glass rounded-[var(--radius-lg)] p-3.5">
      <label className="flex cursor-pointer items-center justify-between gap-3 text-sm text-text">
        <span>
          Flood-control projects
          <span className="block text-2xs text-text-faint">
            {on && points
              ? `${shownCount(points, year).toLocaleString()} DPWH projects${year != null ? ` funded up to ${year}` : ""}`
              : on && loading
                ? "Loading projects…"
                : "Completed DPWH works, 2021–2025"}
          </span>
        </span>
        <input
          type="checkbox"
          role="switch"
          className="h-4 w-4 accent-[var(--accent)]"
          checked={on}
          onChange={(event) => onChange(event.target.checked)}
        />
      </label>
      {on ? (
        <>
          <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
            {types.map(([type, color]) => (
              <li key={type} className="flex items-center gap-1.5 text-2xs text-text-muted">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full border border-white" style={{ background: color }} aria-hidden />
                {type}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-2xs text-text-faint">Hover or click a point for its type, place, year, cost and contract ID. Contractors are not shown.</p>
          <SourceCaption sources={SOURCE} />
        </>
      ) : null}
    </div>
  );
}
