"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import MapGL, {
  AttributionControl,
  Layer,
  Source,
  type MapLayerMouseEvent,
  type MapRef,
} from "react-map-gl/maplibre";
import {
  setWorkerUrl,
  type ExpressionSpecification,
  type FilterSpecification,
  type LngLatBoundsLike,
  type Map as MapLibreMap,
} from "maplibre-gl";

import { MapControls, MapTooltip } from "@/components/ui";
import type { BoundaryCollection } from "@/lib/api/hooks";
import type { MetricInfo, MetricValue } from "@/lib/api/types";
import { featureBounds, PHILIPPINES_LABEL_AREA } from "@/lib/geo";
import { SCALE_COLORS, type ScaleClass } from "@/lib/design/tokens";
import { classLabelsFor, fifthLabelFor, formatMetricValue, NCR_BOUNDS, PHILIPPINES_BOUNDS } from "@/lib/metrics";

// MapLibre finds its worker next to its own module file, which the bundler moves; point it at the emitted asset.
setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);

// Free vector basemap, no key needed. Its own attribution (OpenFreeMap, OpenMapTiles, OSM) comes with the style.
const BASEMAP_STYLE = "https://tiles.openfreemap.org/styles/positron";
const BOUNDARY_ATTRIBUTION =
  'Boundaries: <a href="https://data.humdata.org/dataset/cod-ab-phl" target="_blank" rel="noreferrer">OCHA / HDX COD-AB</a> (CC BY)';

const SOURCE_ID = "lgus";
const FILL_LAYER_ID = "lgu-fill";
const OUTLINE_COLOR = "rgba(34, 51, 0, 0.28)";
const SELECTED_COLOR = "#223300";
const EDGE_PADDING = 32;

type HoverState = { psgc: string; name: string; province: string; x: number; y: number };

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
 * its unit; low-is-concern metrics name their band ("4–4.75% · high concern") or fifth instead of "Very low … Very high".
 */
function tooltipText(metric: MetricInfo, value: MetricValue | undefined, bandLabels?: Partial<Record<ScaleClass, string>>) {
  const classLabels = classLabelsFor(metric);
  const scoreClass = value?.score_class as ScaleClass | undefined;
  if (classLabels) return { classText: scoreClass ? classLabels[scoreClass] : undefined };
  const classText = metric.fixed_bands && scoreClass ? bandLabels?.[scoreClass] : fifthLabelFor(metric, scoreClass);
  return { classText, valueText: formatMetricValue(metric, value?.value ?? null) };
}

/** Seas that border the Philippines; their labels sit outside the outline but are kept. */
const KEPT_SEA_LABELS = ["Philippine Sea", "Celebes Sea"];

/**
 * Hides basemap labels (places, seas, roads) outside the Philippines by adding a `within` test to every symbol
 * layer's filter. Our own layers are added later and stay untouched. The basemap's filters are all expressions,
 * so they can be combined with `all`; a legacy-syntax filter would make MapLibre reject the combined one.
 * The Philippine Sea and Celebes Sea labels sit outside the outline but are kept, matched by English name.
 */
function restrictBasemapLabelsToPhilippines(map: MapLibreMap) {
  const keepLabel = [
    "any",
    ["within", PHILIPPINES_LABEL_AREA],
    ["match", ["get", "name_en"], KEPT_SEA_LABELS, true, false],
  ] as FilterSpecification;
  for (const layer of map.getStyle().layers) {
    if (layer.type !== "symbol") continue;
    map.setFilter(layer.id, layer.filter ? (["all", layer.filter, keepLabel] as FilterSpecification) : keepLabel);
  }
}

const byPsgc = (psgc: string | null): ExpressionSpecification => ["==", ["get", "psgc"], psgc ?? ""];

export type LguMapProps = {
  boundaries: BoundaryCollection;
  metric: MetricInfo | undefined;
  values: MetricValue[] | undefined;
  /** Range labels per class for fixed-band metrics (the legend's wording), used in the tooltip. */
  bandLabels?: Partial<Record<ScaleClass, string>>;
  selectedPsgc: string | null;
  onSelect: (psgc: string) => void;
  /** Pixels covered by the docked LGU panel on the right, kept clear when fitting the view. */
  rightInset: number;
};

/** Full-screen choropleth of LGU boundaries over the basemap, with hover tooltip and click-to-select. */
export default function LguMap({ boundaries, metric, values, bandLabels, selectedPsgc, onSelect, rightInset }: LguMapProps) {
  const mapRef = useRef<MapRef>(null);
  // Our layers go under the basemap's labels; the first label layer is known only once the style loads.
  const [labelLayerId, setLabelLayerId] = useState<string | null>(null);
  const [hover, setHover] = useState<HoverState | null>(null);

  const focusNcr = metric?.coverage === "ncr";
  const fillColor = useMemo(() => fillColorExpression(values), [values]);
  const valueByPsgc = useMemo(() => new Map(values?.map((v) => [v.psgc, v])), [values]);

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
    restrictBasemapLabelsToPhilippines(map);
    setLabelLayerId(map.getStyle().layers.find((layer) => layer.type === "symbol")?.id ?? "");
  }, []);

  const onMouseMove = useCallback((event: MapLayerMouseEvent) => {
    const props = event.features?.[0]?.properties as { psgc: string; name: string; province: string } | undefined;
    setHover(props ? { psgc: props.psgc, name: props.name, province: props.province, x: event.point.x, y: event.point.y } : null);
  }, []);

  const onClick = useCallback(
    (event: MapLayerMouseEvent) => {
      const psgc = event.features?.[0]?.properties?.psgc as string | undefined;
      if (!psgc) return;
      clickedPsgc.current = psgc;
      onSelect(psgc);
    },
    [onSelect],
  );

  const hovered = hover ? valueByPsgc.get(hover.psgc) : undefined;
  const beforeId = labelLayerId || undefined;

  return (
    <div className="absolute inset-0">
      <MapGL
        ref={mapRef}
        mapStyle={BASEMAP_STYLE}
        initialViewState={{ bounds: PHILIPPINES_BOUNDS, fitBoundsOptions: { padding: EDGE_PADDING } }}
        minZoom={4}
        maxZoom={14}
        dragRotate={false}
        pitchWithRotate={false}
        attributionControl={false}
        interactiveLayerIds={ready ? [FILL_LAYER_ID] : []}
        cursor={hover ? "pointer" : "grab"}
        onLoad={onLoad}
        onMouseMove={onMouseMove}
        onMouseLeave={() => setHover(null)}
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
      </MapGL>

      <div className="absolute left-4 top-1/2 -translate-y-1/2">
        <MapControls
          onZoomIn={() => mapRef.current?.zoomIn()}
          onZoomOut={() => mapRef.current?.zoomOut()}
          onReset={resetView}
        />
      </div>

      {hover && metric ? (
        <div className="absolute z-10" style={{ left: hover.x + 14, top: hover.y + 14 }}>
          <MapTooltip
            name={hover.name}
            province={hover.province}
            label={metric.label}
            value={hovered?.score_class ?? null}
            {...tooltipText(metric, hovered, bandLabels)}
          />
        </div>
      ) : null}
    </div>
  );
}
