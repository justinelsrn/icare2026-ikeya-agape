"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";

import { ApiErrorState } from "@/components/explorer/api-state";
import { mapCaveat } from "@/components/impact/impact-copy";
import { markerFor } from "@/components/impact/impact-markers";
import { useFloodMap } from "@/lib/api/hooks";
import type { LguFloodMap as FloodMapData, MappedWork } from "@/lib/api/types";
import { useMediaQuery } from "@/lib/hooks";

import { FloodMapControls, type YearRange } from "./flood-map-controls";

// MapLibre needs the browser (WebGL, window), so the map is loaded on the client only, in its own chunk.
const LguFloodMap = dynamic(() => import("./lgu-flood-map"), { ssr: false, loading: () => <MapLoading /> });

const DESKTOP_QUERY = "(min-width: 1024px)";

function MapLoading() {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <p className="text-sm text-text-muted" role="status">
        Loading map…
      </p>
    </div>
  );
}

const completionYear = (work: MappedWork) => Number(work.completed.slice(0, 4));

function LoadedMap({ data }: { data: FloodMapData }) {
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const limits = useMemo<YearRange>(
    () => [data.first_year, Math.max(data.first_year, ...data.works.map(completionYear))],
    [data],
  );
  const [showFlood, setShowFlood] = useState(true);
  const [showWorks, setShowWorks] = useState(true);
  const [years, setYears] = useState<YearRange>(limits);
  const [hiddenTypes, setHiddenTypes] = useState<ReadonlySet<string>>(new Set());

  const inYears = useMemo(
    () => data.works.filter((work) => completionYear(work) >= years[0] && completionYear(work) <= years[1]),
    [data, years],
  );
  const shown = useMemo(
    () => (showWorks ? inYears.filter((work) => !hiddenTypes.has(markerFor(work.type).label)) : []),
    [showWorks, inYears, hiddenTypes],
  );

  const toggleType = (label: string) => {
    const next = new Set(hiddenTypes);
    if (!next.delete(label)) next.add(label);
    setHiddenTypes(next);
  };

  return (
    <>
      <LguFloodMap data={data} works={shown} showFlood={showFlood} controlsDocked={isDesktop} />
      <FloodMapControls
        allWorks={data.works}
        worksInYears={inYears}
        shownCount={shown.length}
        showFlood={showFlood}
        onShowFlood={setShowFlood}
        showWorks={showWorks}
        onShowWorks={setShowWorks}
        years={years}
        yearLimits={limits}
        onYears={setYears}
        hiddenTypes={hiddenTypes}
        onToggleType={toggleType}
        caveat={mapCaveat(data.unmapped_projects)}
      />
    </>
  );
}

/** Interactive map of one LGU: flood zones, completed works, and their filters. */
export function FloodMapView({ psgc }: { psgc: string }) {
  const { data, error } = useFloodMap(psgc);
  return (
    <main className="relative h-dvh w-full overflow-hidden bg-bg">
      {data ? <LoadedMap key={psgc} data={data} /> : error ? null : <MapLoading />}
      {error ? (
        <div className="absolute inset-0 grid place-items-center p-6">
          <ApiErrorState error={error} title="Could not load this map" />
        </div>
      ) : null}
      <header className="glass absolute left-4 top-4 z-10 w-80 max-w-[calc(100vw-5.5rem)] rounded-[var(--radius-lg)] px-3.5 py-2.5">
        <Link href={`/?lgu=${psgc}&view=projects`} className="text-xs text-text-muted underline decoration-dotted hover:text-text">
          Back to Projects
        </Link>
        <h1 className="truncate text-base font-semibold text-text">{data?.name.trim() ?? "LGU flood map"}</h1>
      </header>
    </main>
  );
}
