"use client";

import { useState } from "react";

import { ApiErrorState, SectionSkeleton } from "@/components/explorer/api-state";
import { Button } from "@/components/ui";
import { useImpactMonitoring } from "@/lib/api/hooks";
import type { ImpactMonitoring as ImpactMonitoringData } from "@/lib/api/types";

import { ImpactChart } from "./impact-chart";
import { LATEST_WORKS_HEADING, NO_MAP_NOTE, ON_TIME_NOTE, WORKS_HEADING } from "./impact-copy";
import { ImpactMap } from "./impact-map";
import { ImpactTable } from "./impact-table";
import styles from "./impact.module.css";

/** document = the printed advisory ; panel = the narrow plan panel. */
type Layout = "document" | "panel";

const PANEL_ROWS = 3;
const STREET_IMAGE_SIZE: Record<Layout, number> = { document: 2200, panel: 1200 };

/** The latest works one by one. */
function WorksList({ data, layout }: { data: ImpactMonitoringData; layout: Layout }) {
  const [showAll, setShowAll] = useState(layout === "document");
  const projects = showAll ? data.projects : data.projects.slice(0, PANEL_ROWS);
  const unlisted = data.total_projects - data.projects.length;
  return (
    <>
      <ImpactTable projects={projects} />
      {data.projects.length > projects.length ? (
        <Button variant="ghost" size="sm" onClick={() => setShowAll(true)}>
          Show all {data.projects.length} works
        </Button>
      ) : null}
      {showAll && unlisted > 0 ? <p>and {unlisted.toLocaleString()} more completed works not listed</p> : null}
      <p className={styles.note}>
        Works completed since {data.first_year}, most recent first. {ON_TIME_NOTE}
      </p>
    </>
  );
}

function Works({ data, layout }: { data: ImpactMonitoringData; layout: Layout }) {
  if (!data.projects.length) return <p>No completed DPWH flood-control works since {data.first_year} are recorded for this LGU.</p>;
  if (data.works_by_flood_zone) return <ImpactChart zones={data.works_by_flood_zone} firstYear={data.first_year} />;
  return <WorksList data={data} layout={layout} />;
}

function ImpactContent({ data, layout, withList }: { data: ImpactMonitoringData; layout: Layout; withList: boolean }) {
  return (
    <div className={styles.root} data-layout={layout}>
      {data.map ? (
        <ImpactMap
          map={data.map}
          lguName={data.name.trim()}
          unmapped={data.unmapped_projects}
          streetImageSize={STREET_IMAGE_SIZE[layout]}
        />
      ) : (
        <p className={styles.note}>{NO_MAP_NOTE}</p>
      )}
      {data.flood_zone_residents != null ? (
        <p className={styles.residents}>
          Residents in medium/high 100-year flood zones: <strong>{data.flood_zone_residents.toLocaleString()}</strong>
        </p>
      ) : null}

      <div className={data.works_by_flood_zone ? styles.keepTogether : undefined}>
        <h3 className={styles.heading}>{WORKS_HEADING}</h3>
        <Works data={data} layout={layout} />
      </div>
      {withList && data.works_by_flood_zone && data.projects.length ? (
        <>
          <h3 className={styles.heading}>{LATEST_WORKS_HEADING}</h3>
          <WorksList data={data} layout={layout} />
        </>
      ) : null}
    </div>
  );
}

/** Completed DPWH flood-control works on the LGU's flood map and charted by flood level; a list where there is no map. */
export function ImpactMonitoring({
  psgc,
  layout,
  withList = false,
}: {
  psgc: string;
  layout: Layout;
  /** List the latest works under the chart as well. */
  withList?: boolean;
}) {
  const { data, error } = useImpactMonitoring(psgc);
  if (error) return <ApiErrorState error={error} title="Could not load the flood-control works" />;
  return data ? <ImpactContent key={psgc} data={data} layout={layout} withList={withList} /> : <SectionSkeleton lines={3} />;
}
