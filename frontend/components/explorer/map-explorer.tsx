"use client";

import dynamic from "next/dynamic";

import { MapLegend, SourceCaption } from "@/components/ui";
import { useBoundaries, useMapMetric, useMapMetrics, useProjectPoints } from "@/lib/api/hooks";
import type { MetricInfo } from "@/lib/api/types";
import { useMediaQuery } from "@/lib/hooks";
import { classLabelsFor, DEFAULT_METRIC, legendCounts, rangeLabelsFor } from "@/lib/metrics";
import { ApiErrorState } from "./api-state";
import { LguPanel, LguSheet } from "./lgu-panel";
import { LguSearchBox } from "./lgu-search-box";
import { MetricControls } from "./metric-controls";
import { ProjectLayerToggle } from "./project-layer-toggle";
import { toSourceCaption } from "./sources";
import { useExplorerParams } from "./use-explorer-params";

// MapLibre needs the browser (WebGL, window), so the map is loaded on the client only, in its own chunk.
const LguMap = dynamic(() => import("./lgu-map"), { ssr: false, loading: () => <MapLoading /> });

const DESKTOP_QUERY = "(min-width: 1024px)";
const PANEL_WIDTH = 520;
const PANEL_GUTTER = 16;

function MapLoading() {
  return (
    <div className="absolute inset-0 grid place-items-center bg-bg">
      <p className="text-sm text-text-muted" role="status">
        Loading map…
      </p>
    </div>
  );
}

/** URL metric if valid, else the default (5% floor check). */
function resolveMetric(metrics: MetricInfo[] | undefined, key: string | null): MetricInfo | undefined {
  return metrics?.find((m) => m.key === key) ?? metrics?.find((m) => m.key === DEFAULT_METRIC) ?? metrics?.[0];
}

/** URL year if the metric has it, else its latest year; null for metrics that don't change by year. */
function resolveYear(metric: MetricInfo | undefined, year: number | null): number | null {
  if (!metric?.years.length) return null;
  return year != null && metric.years.includes(year) ? year : metric.years[metric.years.length - 1];
}

function legendNote(metric: MetricInfo, hasRegionalClasses: boolean): string {
  const scale = classLabelsFor(metric) ? "" : "Class 5 = most concern.";
  const coverage = metric.coverage === "ncr" ? "Metro Manila pilot: other LGUs are not assessed." : "";
  const regional = hasRegionalClasses
    ? "Colors show the national class. Hover a Metro Manila LGU to also see its class within the region."
    : "";
  return [scale, coverage, regional].filter(Boolean).join(" ");
}

/** Home screen: full-screen LGU map with search, metric switcher, legend and the LGU panel. */
export function MapExplorer() {
  const { params, selectLgu, setMetric, setYear, setProjects } = useExplorerParams();
  const isDesktop = useMediaQuery(DESKTOP_QUERY);

  const metrics = useMapMetrics();
  const metric = resolveMetric(metrics.data, params.metric);
  const year = resolveYear(metric, params.year);
  const metricValues = useMapMetric(metric?.key ?? null, year);
  const boundaries = useBoundaries();
  const projectPoints = useProjectPoints(params.projects);

  const selectedPsgc = params.lgu;
  const panelDocked = Boolean(selectedPsgc) && isDesktop;
  const closePanel = () => selectLgu(null);

  const changeMetric = (key: string) => {
    const next = metrics.data?.find((m) => m.key === key);
    // Keep the chosen year when switching between yearly metrics.
    setMetric(key, next?.years.length ? resolveYear(next, year) : null);
  };

  const shown = metricValues.data;
  // The previous metric's response stays in `shown` while the next one loads.
  const current = shown?.metric.key === metric?.key ? shown : undefined;

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-bg">
      {boundaries.error ? (
        <div className="absolute inset-0 grid place-items-center p-6">
          <div className="max-w-md">
            <ApiErrorState error={boundaries.error} title="Could not load the map boundaries" />
          </div>
        </div>
      ) : boundaries.data ? (
        <LguMap
          boundaries={boundaries.data}
          metric={metric}
          values={current?.values}
          regionalClasses={current?.regional_classes}
          bandLabels={metric ? rangeLabelsFor(metric, shown?.class_ranges) : undefined}
          selectedPsgc={selectedPsgc}
          onSelect={selectLgu}
          rightInset={panelDocked ? PANEL_WIDTH + PANEL_GUTTER : 0}
          projects={params.projects ? projectPoints.data : undefined}
          projectYear={year}
        />
      ) : (
        <MapLoading />
      )}

      <div className="absolute left-4 top-4 z-10 flex w-[22rem] max-w-[calc(100vw-2rem)] flex-col gap-2">
        <p className="px-1 text-sm font-semibold text-text">
          AGAPe <span className="font-normal text-text-muted">· LGU disaster budget decision support</span>
        </p>
        <LguSearchBox onSelect={(lgu) => selectLgu(lgu.psgc)} />
        {metrics.error ? (
          <ApiErrorState error={metrics.error} title="Could not load map metrics" />
        ) : (
          <MetricControls
            metrics={metrics.data}
            metric={metric}
            year={year}
            onMetricChange={changeMetric}
            onYearChange={setYear}
          />
        )}
        <ProjectLayerToggle
          on={params.projects}
          onChange={setProjects}
          points={projectPoints.data}
          loading={projectPoints.isLoading}
          year={year}
        />
        {params.projects && projectPoints.error ? (
          <ApiErrorState error={projectPoints.error} title="Could not load flood-control projects" />
        ) : null}
      </div>

      {metric ? (
        <div className="absolute bottom-10 left-4 z-10 max-lg:hidden">
          {metricValues.error ? (
            <div className="w-72">
              <ApiErrorState error={metricValues.error} title="Could not load map values" />
            </div>
          ) : (
            <MapLegend
              title={shown?.year ? `${metric.label}, ${shown.year}` : metric.label}
              counts={shown ? legendCounts(shown.class_counts) : {}}
              classLabels={classLabelsFor(metric) ?? rangeLabelsFor(metric, shown?.class_ranges)}
              note={legendNote(metric, Object.keys(current?.regional_classes ?? {}).length > 0)}
            >
              <SourceCaption sources={metric.sources.map(toSourceCaption)} />
            </MapLegend>
          )}
        </div>
      ) : null}

      {selectedPsgc && isDesktop ? (
        <aside className="absolute bottom-4 right-4 top-4 z-20" style={{ width: PANEL_WIDTH }}>
          <LguPanel psgc={selectedPsgc} year={year} openProjects={params.projectsTab} onClose={closePanel} />
        </aside>
      ) : null}
      {selectedPsgc && !isDesktop ? <LguSheet psgc={selectedPsgc} year={year} openProjects={params.projectsTab} onClose={closePanel} /> : null}
    </main>
  );
}
