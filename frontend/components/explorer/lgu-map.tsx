"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import MapGL, {
  AttributionControl,
  Layer,
  Popup,
  Source,
  type MapLayerMouseEvent,
  type MapRef,
} from "react-map-gl/maplibre";
import {
  type ExpressionSpecification,
  type FilterSpecification,
  type LngLatBoundsLike,
} from "maplibre-gl";

import { MapControls, MapTooltip } from "@/components/ui";
import type { BoundaryCollection } from "@/lib/api/hooks";
import type { MetricInfo, MetricValue, ProjectPointProperties, ProjectPoints } from "@/lib/api/types";
import { formatRegionalClass } from "@/lib/format";
import { BASEMAP_STYLE } from "@/lib/basemap";
import { applyBasemapPalette, BOUNDARY_ATTRIBUTION, restrictBasemapLabelsToPhilippines } from "@/lib/basemap-theme";
import { featureBounds } from "@/lib/geo";
import { compactPHP, PROJECT_OTHER_COLOR, PROJECT_TYPE_COLORS, SCALE_COLORS, type ScaleClass } from "@/lib/design/tokens";
import { classLabelsFor, fifthLabelFor, formatMetricValue, NCR_BOUNDS, PHILIPPINES_BOUNDS } from "@/lib/metrics";

const SOURCE_ID = "lgus";
const FILL_LAYER_ID = "lgu-fill";
const PROJECTS_SOURCE_ID = "projects";
const PROJECTS_LAYER_ID = "project-points";
const OUTLINE_COLOR = "rgba(27, 38, 50, 0.28)";
const SELECTED_COLOR = "#1b2632";
const EDGE_PADDING = 32;

type HoverState = { psgc: string; name: string; province: string; x: number; y: number };
type ProjectPopup = ProjectPointProperties & { longitude: number; latitude: number };

/** Point colour by intervention type, from the shared token table. */
const PROJECT_COLOR_EXPRESSION = [
  "match",
  ["get", "type"],
  ...Object.entries(PROJECT_TYPE_COLORS).flat(),
  PROJECT_OTHER_COLOR,
] as unknown as ExpressionSpecification;

/** Projects funded up to the map year (program year); every project when the metric has no year. */
function projectYearFilter(year: number | null): FilterSpecification {
  return year == null ? ["has", "type"] : ["<=", ["coalesce", ["get", "year"], 0], year];
}

/** Drops wording that differs only in form ("Construction of ... Structure", "(new)"), to spot a redundant work type. */
function workKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/^construction of /, "")
    .replace(/ (structure|facility)$/, "")
    .trim();
}

function ProjectPopupContent({ project, place }: { project: ProjectPointProperties; place?: string }) {
  const showWork = project.work != null && workKey(project.work) !== workKey(project.type);
  return (
    <div className="min-w-44 max-w-64 space-y-0.5 font-sans text-xs text-text">
      <p className="font-semibold">{project.type}</p>
      {showWork ? <p className="text-text-muted">{project.work}</p> : null}
      {place ? <p className="text-text-muted">{place}</p> : null}
      <p className="text-text-muted">
        Program year {project.year ?? "n/a"}
        {project.cost != null ? ` · ${compactPHP(project.cost)}` : null}
      </p>
      {project.completed ? <p className="text-text-muted">Completed {project.completed}</p> : null}
      <p className="text-2xs text-text-faint">
        {project.contract_id ? `DPWH contract ${project.contract_id} via BetterGov` : "DPWH contract via BetterGov"}
      </p>
    </div>
  );
}

/** Colours each LGU by its 1–5 class; LGUs without a value fall back to "not assessed". */
function fillColorExpression(values: MetricValue[] | undefined): ExpressionSpecification | string {
  const byClass: Record<ScaleClass, string[]> = { 1: [], 2: [], 3: [], 4: [], 5: [] };
  for (const v of values ?? []) {
    if (v.score_class != null) byClass[v.score_class as ScaleClass]?.push(v.psgc);
  }
  const branches = ([1, 2, 3, 4, 5] as const).flatMap((c) => (byClass[c].length ? [byClass[c], SCALE_COLORS[c]] : []));
  if (!branches.length) return SCALE_COLORS.na;
  // Spread branches defeat the tuple type; the shape is ["match", input, labels, colour, ..., fallback].
  return ["match", ["get", "psgc"], ...branches, SCALE_COLORS.na] as unknown as ExpressionSpecification;
}

/**
 * Tooltip wording: renamed classes (above / at the floor / below) stand alone; other metrics add the value with
 * its unit, and both classes where Metro Manila LGUs have one of their own; low-is-concern metrics name their band ("4–4.75% · high concern") or fifth instead of "Very low … Very high".
 */
function tooltipText(
  metric: MetricInfo,
  value: MetricValue | undefined,
  regionalClass: number | undefined,
  bandLabels?: Partial<Record<ScaleClass, string>>,
) {
  const classLabels = classLabelsFor(metric);
  const scoreClass = value?.score_class as ScaleClass | undefined;
  if (classLabels) return { classText: scoreClass ? classLabels[scoreClass] : undefined };
  const classText =
    formatRegionalClass(scoreClass ?? null, regionalClass) ??
    (metric.fixed_bands && scoreClass ? bandLabels?.[scoreClass] : fifthLabelFor(metric, scoreClass));
  return { classText, valueText: formatMetricValue(metric, value?.value ?? null) };
}

const byPsgc = (psgc: string | null): ExpressionSpecification => ["==", ["get", "psgc"], psgc ?? ""];

export type LguMapProps = {
  boundaries: BoundaryCollection;
  metric: MetricInfo | undefined;
  values: MetricValue[] | undefined;
  /** PSGC -> class among Metro Manila LGUs, shown in the tooltip beside the national class. */
  regionalClasses?: Record<string, number>;
  /** Range labels per class for fixed-band metrics (the legend's wording), used in the tooltip. */
  bandLabels?: Partial<Record<ScaleClass, string>>;
  selectedPsgc: string | null;
  onSelect: (psgc: string) => void;
  /** Flood-control project points to draw over the choropleth; undefined = layer off. */
  projects?: ProjectPoints;
  /** Show projects funded up to this year; null = all. */
  projectYear?: number | null;
  /** Pixels covered by the docked LGU panel on the right, kept clear when fitting the view. */
  rightInset: number;
};

/** Full-screen choropleth of LGU boundaries over the basemap, with hover tooltip and click-to-select. */
export default function LguMap({
  boundaries,
  metric,
  values,
  regionalClasses,
  bandLabels,
  selectedPsgc,
  onSelect,
  rightInset,
  projects,
  projectYear = null,
}: LguMapProps) {
  const mapRef = useRef<MapRef>(null);
  // Our layers go under the basemap's labels; the first label layer is known only once the style loads.
  const [labelLayerId, setLabelLayerId] = useState<string | null>(null);
  const [hover, setHover] = useState<HoverState | null>(null);
  const [hoverProject, setHoverProject] = useState<(ProjectPointProperties & { x: number; y: number }) | null>(null);
  const [popup, setPopup] = useState<ProjectPopup | null>(null);

  const focusNcr = metric?.coverage === "ncr";
  const fillColor = useMemo(() => fillColorExpression(values), [values]);
  const valueByPsgc = useMemo(() => new Map(values?.map((v) => [v.psgc, v])), [values]);
  const lguNameByPsgc = useMemo(
    () => new Map(boundaries.features.map((f) => [f.properties.psgc, f.properties.name])),
    [boundaries],
  );

  // Read through a ref so opening or closing the panel doesn't re-run the fit effects below.
  const rightInsetRef = useRef(rightInset);
  useEffect(() => {
    rightInsetRef.current = rightInset;
  }, [rightInset]);

  // `maxZoom` is only passed when set: an explicit undefined overrides MapLibre's default and yields NaN.
  const fit = useCallback((bounds: LngLatBoundsLike, options: { maxZoom?: number } = {}) => {
    mapRef.current?.fitBounds(bounds, {
      padding: { top: EDGE_PADDING, bottom: EDGE_PADDING, left: EDGE_PADDING, right: rightInsetRef.current + EDGE_PADDING },
      duration: 800,
      ...options,
    });
  }, []);

  const resetView = useCallback(() => fit(focusNcr ? NCR_BOUNDS : PHILIPPINES_BOUNDS), [fit, focusNcr]);

  const ready = labelLayerId !== null;

  // NCR-only metrics: fly to Metro Manila.
  useEffect(() => {
    if (ready && focusNcr) fit(NCR_BOUNDS);
  }, [ready, focusNcr, fit]);

  // Zoom to an LGU picked from search or a shared link; one clicked on the map is already in view.
  const clickedPsgc = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || !selectedPsgc) return;
    if (selectedPsgc === clickedPsgc.current) {
      clickedPsgc.current = null; // so picking it again from search still zooms
      return;
    }
    const selected = boundaries.features.find((f) => f.properties.psgc === selectedPsgc);
    if (selected) fit(featureBounds(selected), { maxZoom: 11 });
  }, [ready, selectedPsgc, boundaries, fit]);

  const onLoad = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    applyBasemapPalette(map);
    restrictBasemapLabelsToPhilippines(map);
    setLabelLayerId(map.getStyle().layers.find((layer) => layer.type === "symbol")?.id ?? "");
  }, []);

  // Project points sit above the LGU fill, so they win when both are under the pointer.
  const onMouseMove = useCallback((event: MapLayerMouseEvent) => {
    const project = event.features?.find((f) => f.layer.id === PROJECTS_LAYER_ID);
    const onProject = project !== undefined;
    setHoverProject(project ? { ...(project.properties as ProjectPointProperties), x: event.point.x, y: event.point.y } : null);
    const lgu = event.features?.find((f) => f.layer.id === FILL_LAYER_ID);
    const props = onProject ? undefined : (lgu?.properties as { psgc: string; name: string; province: string } | undefined);
    setHover(props ? { psgc: props.psgc, name: props.name, province: props.province, x: event.point.x, y: event.point.y } : null);
  }, []);

  const onClick = useCallback(
    (event: MapLayerMouseEvent) => {
      const project = event.features?.find((f) => f.layer.id === PROJECTS_LAYER_ID);
      if (project && project.geometry.type === "Point") {
        const [longitude, latitude] = project.geometry.coordinates;
        setPopup({ ...(project.properties as ProjectPointProperties), longitude, latitude });
        return;
      }
      setPopup(null);
      const psgc = event.features?.find((f) => f.layer.id === FILL_LAYER_ID)?.properties?.psgc as string | undefined;
      if (!psgc) return;
      clickedPsgc.current = psgc;
      onSelect(psgc);
    },
    [onSelect],
  );

  const showProjects = ready && projects !== undefined;
  const yearFilter = useMemo(() => projectYearFilter(projectYear), [projectYear]);

  const hovered = hover ? valueByPsgc.get(hover.psgc) : undefined;
  const beforeId = labelLayerId || undefined;

  return (
    <div className="map-canvas absolute inset-0">
      <MapGL
        ref={mapRef}
        mapStyle={BASEMAP_STYLE}
        initialViewState={{ bounds: PHILIPPINES_BOUNDS, fitBoundsOptions: { padding: EDGE_PADDING } }}
        minZoom={4}
        maxZoom={14}
        dragRotate={false}
        pitchWithRotate={false}
        attributionControl={false}
        interactiveLayerIds={ready ? (showProjects ? [PROJECTS_LAYER_ID, FILL_LAYER_ID] : [FILL_LAYER_ID]) : []}
        cursor={hover || hoverProject ? "pointer" : "grab"}
        onLoad={onLoad}
        onMouseMove={onMouseMove}
        onMouseLeave={() => {
          setHover(null);
          setHoverProject(null);
        }}
        onClick={onClick}
        style={{ position: "absolute", inset: 0 }}
      >
        <AttributionControl position="bottom-left" compact customAttribution={BOUNDARY_ATTRIBUTION} />
        {ready ? (
          <Source id={SOURCE_ID} type="geojson" data={boundaries}>
            <Layer
              id={FILL_LAYER_ID}
              type="fill"
              beforeId={beforeId}
              paint={{ "fill-color": fillColor, "fill-opacity": 0.82 }}
            />
            <Layer
              id="lgu-outline"
              type="line"
              beforeId={beforeId}
              paint={{
                "line-color": OUTLINE_COLOR,
                "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.2, 10, 1],
              }}
            />
            <Layer
              id="lgu-hover"
              type="line"
              beforeId={beforeId}
              filter={byPsgc(hover?.psgc ?? null)}
              paint={{ "line-color": SELECTED_COLOR, "line-width": 1.5 }}
            />
            <Layer
              id="lgu-selected-casing"
              type="line"
              beforeId={beforeId}
              filter={byPsgc(selectedPsgc)}
              paint={{ "line-color": "#ffffff", "line-width": 5 }}
            />
            <Layer
              id="lgu-selected"
              type="line"
              beforeId={beforeId}
              filter={byPsgc(selectedPsgc)}
              paint={{ "line-color": SELECTED_COLOR, "line-width": 2.5 }}
            />
          </Source>
        ) : null}
        {showProjects ? (
          <Source id={PROJECTS_SOURCE_ID} type="geojson" data={projects}>
            {/* No beforeId: points draw above the basemap labels so small sites stay visible. */}
            <Layer
              id={PROJECTS_LAYER_ID}
              type="circle"
              filter={yearFilter}
              paint={{
                "circle-color": PROJECT_COLOR_EXPRESSION,
                "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 2, 9, 3.5, 13, 6],
                "circle-stroke-color": "#ffffff",
                "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 5, 0.3, 10, 1],
                "circle-opacity": 0.9,
              }}
            />
          </Source>
        ) : null}
        {showProjects && popup ? (
          <Popup
            longitude={popup.longitude}
            latitude={popup.latitude}
            anchor="bottom"
            offset={8}
            closeOnClick={false}
            onClose={() => setPopup(null)}
            className="[&_.maplibregl-popup-content]:font-sans"
          >
            <ProjectPopupContent project={popup} place={lguNameByPsgc.get(popup.psgc)} />
          </Popup>
        ) : null}
      </MapGL>

      <div className="absolute left-4 top-1/2 -translate-y-1/2">
        <MapControls
          onZoomIn={() => mapRef.current?.zoomIn()}
          onZoomOut={() => mapRef.current?.zoomOut()}
          onReset={resetView}
        />
      </div>

      {hoverProject && showProjects ? (
        <div
          className="glass pointer-events-none absolute z-10 rounded-[var(--radius-md)] px-3 py-2"
          style={{ left: hoverProject.x + 14, top: hoverProject.y + 14 }}
          role="tooltip"
        >
          <ProjectPopupContent project={hoverProject} place={lguNameByPsgc.get(hoverProject.psgc)} />
        </div>
      ) : null}

      {hover && metric ? (
        <div className="absolute z-10" style={{ left: hover.x + 14, top: hover.y + 14 }}>
          <MapTooltip
            name={hover.name}
            province={hover.province}
            label={metric.label}
            value={hovered?.score_class ?? null}
            {...tooltipText(metric, hovered, regionalClasses?.[hover.psgc], bandLabels)}
          />
        </div>
      ) : null}
    </div>
  );
}
