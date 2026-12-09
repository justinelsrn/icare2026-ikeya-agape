"use client";

/* Static map of an LGU's flood zones and flood-control works. Inline SVG, so it prints fast and
   prints even when the browser's "Background graphics" option is off. The streets underneath are a still image; without
   them (offline, or still loading) the map stands on its own. */

import { useId } from "react";

import type { ImpactMap as ImpactMapData } from "@/lib/api/types";
import { HAZARD_COLORS, SCALE_COLORS } from "@/lib/design/tokens";
import { useStreetImage } from "@/lib/use-street-image";

import { MAP_SOURCES, mapCaveat, STREETS_CREDIT } from "./impact-copy";
import styles from "./impact.module.css";

const INK = "#1b2632";
const LAND = "#f6f2eb";
const FLOOD_OPACITY = 0.6; // streets and their names show through
const CROWDED_POINTS = 150; // above this, smaller markers keep the streets visible
const MARKER_COLOR = SCALE_COLORS[4]; // rust: stands out from the flood blues, also in greyscale

/* ---------- Project markers: one shape per type while there are few, otherwise one shape for all ---------- */

const MARKER_SHAPES = [
  "M-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0z", // circle
  "M-5.5-5.5h11v11h-11z", // square
  "M0-7 7 5.5H-7z", // triangle
  "M0-7.5 7.5 0 0 7.5-7.5 0z", // diamond
];

type MarkerKey = { label: string; shape: string };

function markerKeys(points: ImpactMapData["points"]): Map<string, MarkerKey> {
  const types = [...new Set(points.map((p) => p.type))].sort();
  const byType = types.length <= MARKER_SHAPES.length;
  return new Map(
    types.map((type, i) => [
      type,
      byType ? { label: type, shape: MARKER_SHAPES[i] } : { label: "Flood-control project", shape: MARKER_SHAPES[0] },
    ]),
  );
}

function Marker({ shape, transform }: { shape: string; transform?: string }) {
  return <path d={shape} transform={transform} fill={MARKER_COLOR} stroke="#ffffff" strokeWidth="1.5" />;
}

/* ---------- Scale bar ---------- */

/** The longest round distance (1, 2 or 5 x 10^n m) that fits in a quarter of the map's width. */
function scaleBar(map: ImpactMapData): { units: number; label: string } {
  const room = (map.width / 4) * map.metres_per_unit;
  const power = 10 ** Math.floor(Math.log10(room));
  const metres = [5, 2, 1].map((n) => n * power).find((d) => d <= room) ?? power;
  return { units: metres / map.metres_per_unit, label: metres >= 1000 ? `${metres / 1000} km` : `${metres} m` };
}

/* ---------- Legend ---------- */

function FloodSwatch({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 16 12" className={styles.swatch} aria-hidden="true">
      <rect x=".5" y=".5" width="15" height="11" fill={color} fillOpacity={FLOOD_OPACITY} stroke={INK} strokeWidth="1" />
    </svg>
  );
}

function MarkerSwatch({ shape }: { shape: string }) {
  return (
    <svg viewBox="-8 -8 16 16" className={styles.swatch} aria-hidden="true">
      <Marker shape={shape} />
    </svg>
  );
}

function Legend({ map, keys }: { map: ImpactMapData; keys: Map<string, MarkerKey> }) {
  const markers = [...new Map([...keys.values()].map((key) => [key.label, key])).values()];
  return (
    <div className={styles.legend}>
      <div>
        <p className={styles.legendTitle}>Modeled 100-year flood</p>
        {map.has_flood_map ? (
          <ul>
            {map.flood.map((zone) => (
              <li key={zone.level} className={styles.legendItem}>
                <FloodSwatch color={HAZARD_COLORS.flood[zone.level - 1]} />
                {zone.label}
              </li>
            ))}
          </ul>
        ) : (
          <p>No NOAH 100-year flood map covers this LGU.</p>
        )}
      </div>
      {markers.length ? (
        <div>
          <p className={styles.legendTitle}>Completed DPWH works</p>
          <ul>
            {markers.map((marker) => (
              <li key={marker.label} className={styles.legendItem}>
                <MarkerSwatch shape={marker.shape} />
                {marker.label}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

export function ImpactMap({
  map,
  lguName,
  unmapped,
  streetImageSize,
}: {
  map: ImpactMapData;
  lguName: string;
  unmapped: number;
  /** Longer side of the street image in pixels; its labels scale with it. */
  streetImageSize: number;
}) {
  const clipId = `lgu${useId().replace(/[^\w-]/g, "")}`; // plain id: it is referenced from url(#…)
  const keys = markerKeys(map.points);
  const bar = scaleBar(map);
  const markerScale = map.points.length > CROWDED_POINTS ? 0.65 : 1;
  const barY = map.height - 10;
  const streets = useStreetImage({ bounds: map.bounds, aspect: map.width / map.height, size: streetImageSize });
  return (
    <figure className={styles.figure}>
      <svg
        viewBox={`0 0 ${map.width} ${map.height}`}
        className={styles.map}
        role="img"
        aria-label={`Map of ${lguName}: modeled 100-year flood zones and ${map.points.length} completed DPWH flood-control works`}
      >
        <clipPath id={clipId}>
          <path d={map.boundary} clipRule="evenodd" />
        </clipPath>
        {streets ? (
          <>
            <image href={streets} width={map.width} height={map.height} preserveAspectRatio="none" />
            {/* Fade what lies outside the LGU */}
            <path d={`M0 0h${map.width}v${map.height}h${-map.width}z${map.boundary}`} fill="#ffffff" fillOpacity="0.55" fillRule="evenodd" />
          </>
        ) : (
          <path d={map.boundary} fill={LAND} fillRule="evenodd" />
        )}
        <g clipPath={`url(#${clipId})`} opacity={FLOOD_OPACITY}>
          {map.flood.map((zone) => (
            <path key={zone.level} d={zone.path} fill={HAZARD_COLORS.flood[zone.level - 1]} fillRule="evenodd" />
          ))}
        </g>
        <path d={map.boundary} fill="none" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        {map.points.map((point, i) => (
          <Marker key={i} shape={keys.get(point.type)!.shape} transform={`translate(${point.x} ${point.y}) scale(${markerScale})`} />
        ))}
        <path d={`M10 ${barY - 6}v6h${bar.units}v-6`} fill="none" stroke="#ffffff" strokeWidth="4" />
        <path d={`M10 ${barY - 6}v6h${bar.units}v-6`} fill="none" stroke={INK} strokeWidth="1.5" />
        <text x={16 + bar.units} y={barY} fontSize="14" fill={INK} stroke="#ffffff" strokeWidth="3" paintOrder="stroke">
          {bar.label}
        </text>
      </svg>
      <figcaption className={styles.mapSide}>
        <Legend map={map} keys={keys} />
        <div className={styles.caption}>
          <p>{mapCaveat(unmapped)}</p>
          <p>
            {MAP_SOURCES}
            {streets ? ` ${STREETS_CREDIT}` : null}
          </p>
        </div>
      </figcaption>
    </figure>
  );
}
