"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import type { Feature, FeatureCollection, MultiPolygon, Point, Polygon } from "geojson";
import type { ExpressionSpecification, Map as MapLibreMap } from "maplibre-gl";
import { useMemo, useRef, useState } from "react";
import MapGL, { AttributionControl, Layer, Popup, Source, type MapLayerMouseEvent, type MapRef } from "react-map-gl/maplibre";

import { MARKERS, markerFor, type MarkerStyle } from "@/components/impact/impact-markers";
import { MapControls } from "@/components/ui";
import type { LguFloodMap as FloodMapData, MappedWork } from "@/lib/api/types";
import { BASEMAP_STYLE } from "@/lib/basemap";
import { applyBasemapPalette, BOUNDARY_ATTRIBUTION } from "@/lib/basemap-theme";
import { HAZARD_COLORS } from "@/lib/design/tokens";
import { featureBounds, type Bounds } from "@/lib/geo";

import { WorkPopup } from "./work-popup";

const WORKS_LAYER_ID = "works";
const INK = "#1b2632";
const LAND_COLOR = "#e9e2d5"; // not the sea blue of the map canvas, which would pass for low flood
const MASK_COLOR = "#eee9df"; // --bg (Cream)
const EDGE_PADDING = 40;
const CONTROLS_WIDTH = 344;
const CONTROLS_HEIGHT_SHARE = 0.4;
const HEADER_HEIGHT = 150; // with the zoom buttons under it
const PAN_ROOM_DEGREES = 0.2; // how far past the LGU the map can be dragged
const ICON_SIZE = 20;
const ICON_PIXEL_RATIO = 2;

const [LOW, MEDIUM, HIGH] = HAZARD_COLORS.flood;
const FLOOD_COLOR: ExpressionSpecification = ["match", ["get", "level"], 3, HIGH, 2, MEDIUM, LOW];

const WORLD_RING = [
  [-180, -85],
  [180, -85],
  [180, 85],
  [-180, 85],
  [-180, -85],
];

/** Everything but the LGU: the world with the LGU's outer rings as holes. */
function outsideOf(boundary: Polygon | MultiPolygon): Feature<Polygon> {
  const parts = boundary.type === "Polygon" ? [boundary.coordinates] : boundary.coordinates;
  return { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [WORLD_RING, ...parts.map(([outer]) => outer)] } };
}

/** The marker's shape as a map icon. */
function markerIcon(marker: MarkerStyle): ImageData {
  const size = ICON_SIZE * ICON_PIXEL_RATIO;
  const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size });
  const context = canvas.getContext("2d")!;
  context.translate(size / 2, size / 2);
  context.scale(ICON_PIXEL_RATIO, ICON_PIXEL_RATIO);
  const shape = new Path2D(marker.shape);
  context.fillStyle = marker.color;
  context.fill(shape);
  context.lineWidth = 1.5;
  context.strokeStyle = "#ffffff";
  context.stroke(shape);
  return context.getImageData(0, 0, size, size);
}

function firstLayerId(map: MapLibreMap, matches: (layer: { id: string; type: string }) => boolean): string | undefined {
  return map.getStyle().layers.find(matches)?.id;
}

type SelectedPoint = { longitude: number; latitude: number; contractIds: string[] };

/** One LGU's streets, flood zones and works, with everything outside its boundary greyed out. */
export default function LguFloodMap({
  data,
  works,
  showFlood,
  controlsDocked,
}: {
  data: FloodMapData;
  /** The works to draw, already filtered. */
  works: MappedWork[];
  showFlood: boolean;
  /** The controls sit on the left (wide screens) rather than along the bottom; the fitted view keeps clear of them. */
  controlsDocked: boolean;
}) {
  const mapRef = useRef<MapRef>(null);
  // Land goes under the basemap and the flood under the streets and their names; which layers those are is known once the style loads.
  const [basemap, setBasemap] = useState<{ lowest?: string; firstStreet?: string } | null>(null);
  const [overWork, setOverWork] = useState(false);
  const [selected, setSelected] = useState<SelectedPoint | null>(null);

  const boundary = useMemo<Feature<Polygon | MultiPolygon>>(
    () => ({ type: "Feature", properties: {}, geometry: data.boundary }),
    [data],
  );
  const outside = useMemo(() => outsideOf(data.boundary), [data]);
  const flood = useMemo<FeatureCollection<MultiPolygon>>(
    () => ({
      type: "FeatureCollection",
      features: data.flood.map(({ level, geometry }) => ({ type: "Feature", properties: { level }, geometry })),
    }),
    [data],
  );
  const points = useMemo<FeatureCollection<Point>>(
    () => ({
      type: "FeatureCollection",
      features: works.map((work) => {
        const { label, order } = markerFor(work.type);
        return {
          type: "Feature",
          properties: { contractId: work.contract_id, icon: label, order },
          geometry: { type: "Point", coordinates: [work.longitude, work.latitude] },
        };
      }),
    }),
    [works],
  );

  const bounds = useMemo(() => featureBounds(boundary), [boundary]);
  const maxBounds = useMemo<Bounds>(() => {
    const [west, south, east, north] = bounds;
    return [west - PAN_ROOM_DEGREES, south - PAN_ROOM_DEGREES, east + PAN_ROOM_DEGREES, north + PAN_ROOM_DEGREES];
  }, [bounds]);
  const padding = controlsDocked
    ? { top: EDGE_PADDING, bottom: EDGE_PADDING, right: EDGE_PADDING, left: CONTROLS_WIDTH + EDGE_PADDING }
    : { top: HEADER_HEIGHT, bottom: window.innerHeight * CONTROLS_HEIGHT_SHARE + EDGE_PADDING, right: 16, left: 16 };

  const onLoad = () => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    applyBasemapPalette(map);
    for (const marker of MARKERS) map.addImage(marker.label, markerIcon(marker), { pixelRatio: ICON_PIXEL_RATIO });
    setBasemap({
      lowest: firstLayerId(map, ({ type }) => type !== "background"),
      firstStreet: firstLayerId(map, ({ id, type }) => type === "symbol" || (type === "line" && /highway|road|street/.test(id))),
    });
  };

  const onClick = (event: MapLayerMouseEvent) => {
    const hits = event.features ?? [];
    const top = hits[0]?.geometry;
    if (top?.type !== "Point") return setSelected(null);
    const [longitude, latitude] = top.coordinates;
    setSelected({ longitude, latitude, contractIds: [...new Set(hits.map((hit) => hit.properties.contractId as string))] });
  };

  const selectedWorks = selected ? works.filter((work) => selected.contractIds.includes(work.contract_id)) : [];

  return (
    <div className="map-canvas absolute inset-0">
      <MapGL
        ref={mapRef}
        mapStyle={BASEMAP_STYLE}
        initialViewState={{ bounds, fitBoundsOptions: { padding } }}
        maxBounds={maxBounds}
        maxZoom={17}
        dragRotate={false}
        pitchWithRotate={false}
        attributionControl={false}
        interactiveLayerIds={basemap ? [WORKS_LAYER_ID] : []}
        cursor={overWork ? "pointer" : "grab"}
        onLoad={onLoad}
        onMouseEnter={() => setOverWork(true)}
        onMouseLeave={() => setOverWork(false)}
        onClick={onClick}
        style={{ position: "absolute", inset: 0 }}
      >
        <AttributionControl position="bottom-left" compact customAttribution={BOUNDARY_ATTRIBUTION} />
        {basemap ? (
          <>
            <Source type="geojson" data={flood}>
              <Layer
                id="flood"
                type="fill"
                beforeId={basemap.firstStreet}
                layout={{ visibility: showFlood ? "visible" : "none" }}
                paint={{ "fill-color": FLOOD_COLOR, "fill-opacity": 0.75, "fill-antialias": false }}
              />
            </Source>
            <Source type="geojson" data={outside}>
              <Layer id="outside" type="fill" paint={{ "fill-color": MASK_COLOR, "fill-opacity": 0.8 }} />
            </Source>
            <Source type="geojson" data={boundary}>
              <Layer id="land" type="fill" beforeId={basemap.lowest} paint={{ "fill-color": LAND_COLOR }} />
              <Layer id="boundary" type="line" paint={{ "line-color": INK, "line-width": 2 }} />
            </Source>
            <Source type="geojson" data={points}>
              <Layer
                id={WORKS_LAYER_ID}
                type="symbol"
                layout={{
                  "icon-image": ["get", "icon"],
                  "icon-allow-overlap": true,
                  "icon-ignore-placement": true,
                  "icon-size": ["interpolate", ["linear"], ["zoom"], 10, 0.6, 14, 1],
                  "symbol-sort-key": ["get", "order"], // rarer types on top
                }}
              />
            </Source>
          </>
        ) : null}
        {selected && selectedWorks.length ? (
          <Popup
            key={selected.contractIds.join()}
            longitude={selected.longitude}
            latitude={selected.latitude}
            offset={10}
            closeOnClick={false}
            onClose={() => setSelected(null)}
          >
            <WorkPopup works={selectedWorks} />
          </Popup>
        ) : null}
      </MapGL>

      <div className="absolute right-4 top-4">
        <MapControls
          onZoomIn={() => mapRef.current?.zoomIn()}
          onZoomOut={() => mapRef.current?.zoomOut()}
          onReset={() => mapRef.current?.fitBounds(bounds, { padding, duration: 800 })}
        />
      </div>
    </div>
  );
}
