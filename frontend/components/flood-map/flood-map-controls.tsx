"use client";

import { MAP_SOURCES, FLOOD_LEVEL_NOTE } from "@/components/impact/impact-copy";
import { FloodLevelList } from "@/components/impact/impact-map";
import { countMarkers, MarkerSwatch } from "@/components/impact/impact-markers";
import { YearRangeSlider } from "@/components/ui";
import type { MappedWork } from "@/lib/api/types";

export type YearRange = [from: number, to: number];

const FLOOD_LEVELS = [
  { level: 3, label: "High" },
  { level: 2, label: "Medium" },
  { level: 1, label: "Low" },
];

const perType = (works: MappedWork[]) => countMarkers(works.map(({ type }) => ({ type, count: 1 })));

function LayerSwitch({ label, detail, on, onChange }: { label: string; detail: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 text-sm font-semibold text-text">
      <span>
        {label}
        <span className="block text-2xs font-normal text-text-faint">{detail}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        className="h-4 w-4 accent-[var(--accent)]"
        checked={on}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

/** Layer switches, the legend that doubles as a type filter, and the years shown. */
export function FloodMapControls({
  allWorks,
  worksInYears,
  shownCount,
  showFlood,
  onShowFlood,
  showWorks,
  onShowWorks,
  years,
  yearLimits,
  onYears,
  hiddenTypes,
  onToggleType,
  caveat,
}: {
  allWorks: MappedWork[];
  /** Works completed in `years`, whatever their type. */
  worksInYears: MappedWork[];
  shownCount: number;
  showFlood: boolean;
  onShowFlood: (on: boolean) => void;
  showWorks: boolean;
  onShowWorks: (on: boolean) => void;
  years: YearRange;
  yearLimits: YearRange;
  onYears: (years: YearRange) => void;
  hiddenTypes: ReadonlySet<string>;
  onToggleType: (label: string) => void;
  caveat: string;
}) {
  const countInYears = new Map(perType(worksInYears).map(({ marker, count }) => [marker.label, count]));
  return (
    <div className="absolute left-4 top-24 z-10 max-h-[calc(100dvh-9rem)] w-80 max-w-[calc(100vw-2rem)] space-y-2 overflow-y-auto max-lg:bottom-10 max-lg:top-auto max-lg:max-h-[40dvh]">
      <section className="glass space-y-2 rounded-[var(--radius-lg)] p-3.5">
        <LayerSwitch label="Flood hazard" detail="Modeled 100-year flood" on={showFlood} onChange={onShowFlood} />
        {showFlood ? (
          <div className="space-y-1 text-2xs text-text-muted">
            <FloodLevelList levels={FLOOD_LEVELS} />
            <p className="text-text-faint">{FLOOD_LEVEL_NOTE}</p>
          </div>
        ) : null}
      </section>
      <section className="glass space-y-3 rounded-[var(--radius-lg)] p-3.5">
        <LayerSwitch
          label="Flood-control projects"
          detail={
            showWorks
              ? `${shownCount.toLocaleString()} of ${allWorks.length.toLocaleString()} mapped DPWH works shown`
              : "Completed DPWH works"
          }
          on={showWorks}
          onChange={onShowWorks}
        />
        {showWorks ? (
          <>
            <fieldset className="space-y-1">
              <legend className="sr-only">Types of work to show</legend>
              {perType(allWorks).map(({ marker }) => (
                <label key={marker.label} className="flex cursor-pointer items-center gap-2 text-xs text-text">
                  <input
                    type="checkbox"
                    className="accent-[var(--accent)]"
                    checked={!hiddenTypes.has(marker.label)}
                    onChange={() => onToggleType(marker.label)}
                  />
                  <MarkerSwatch marker={marker} className="size-4 shrink-0" />
                  <span className="flex-1">{marker.label}</span>
                  <span className="num text-text-muted">{countInYears.get(marker.label) ?? 0}</span>
                </label>
              ))}
            </fieldset>
            <YearRangeSlider label="Completed" value={years} min={yearLimits[0]} max={yearLimits[1]} onChange={onYears} />
          </>
        ) : null}
      </section>
      <section className="glass space-y-1 rounded-[var(--radius-lg)] p-3.5 text-2xs text-text-faint">
        <p>{caveat}</p>
        <p>{MAP_SOURCES}</p>
      </section>
    </div>
  );
}
