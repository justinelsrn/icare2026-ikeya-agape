"use client";

/* Static map of an LGU's flood zones and flood-control works. Inline SVG, so it prints fast and
   prints even when the browser's "Background graphics" option is off. The streets underneath are a still image; without
   them (offline, or still loading) the map stands on its own. */

import { useId } from "react";

import type { ImpactMap as ImpactMapData } from "@/lib/api/types";
import { HAZARD_COLORS } from "@/lib/design/tokens";
import { useStreetImage } from "@/lib/use-street-image";

import { FLOOD_LEVEL_MEANING, FLOOD_LEVEL_NOTE, MAP_SOURCES, mapCaveat, STREETS_CREDIT } from "./impact-copy";
import { countMarkers, Marker, markerFor, MarkerSwatch } from "./impact-markers";
import styles from "./impact.module.css";

const INK = "#1b2632";
const LAND = "#f6f2eb";
const FLOOD_OPACITY = 0.6; // streets and their names show through
const CROWDED_POINTS = 150; // above this, smaller markers keep the streets visible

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

/** The modeled flood levels with what each one means. */
export function FloodLevelList({ levels }: { levels: { level: number; label: string }[] }) {
  return (
    <ul>
      {levels.map(({ level, label }) => (
        <li key={level} className={styles.legendItem}>
          <FloodSwatch color={HAZARD_COLORS.flood[level - 1]} />
          <span>
            <strong>{label}</strong>: {FLOOD_LEVEL_MEANING[level]}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Legend({ map }: { map: ImpactMapData }) {
  const markers = countMarkers(map.points.map(({ type }) => ({ type, count: 1 })));
  return (
    <div className={styles.legend}>
      <div>
        <p className={styles.legendTitle}>Modeled 100-year flood</p>
        {map.has_flood_map ? (
          <>
            <FloodLevelList levels={map.flood} />
            <p className={styles.legendNote}>{FLOOD_LEVEL_NOTE}</p>
          </>
        ) : (
          <p>No NOAH 100-year flood map covers this LGU.</p>
        )}
      </div>
      {markers.length ? (
        <div>
          <p className={styles.legendTitle}>Completed DPWH works, by type</p>
          <ul className={styles.markerList}>
            {markers.map(({ marker, count }) => (
              <li key={marker.label} className={styles.legendItem}>
                <MarkerSwatch marker={marker} className={styles.swatch} />
                {marker.label} ({count.toLocaleString()})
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
  const markers = map.points
    .map((point) => ({ ...point, marker: markerFor(point.type) }))
    .sort((a, b) => a.marker.order - b.marker.order); // common types first, so rare ones are drawn on top
  const bar = scaleBar(map);
  const markerScale = map.points.length > CROWDED_POINTS ? 0.7 : 1;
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
        {markers.map(({ x, y, marker }, i) => (
          <Marker key={i} marker={marker} transform={`translate(${x} ${y}) scale(${markerScale})`} />
        ))}
        <path d={`M10 ${barY - 6}v6h${bar.units}v-6`} fill="none" stroke="#ffffff" strokeWidth="4" />
        <path d={`M10 ${barY - 6}v6h${bar.units}v-6`} fill="none" stroke={INK} strokeWidth="1.5" />
        <text x={16 + bar.units} y={barY} fontSize="14" fill={INK} stroke="#ffffff" strokeWidth="3" paintOrder="stroke">
          {bar.label}
        </text>
      </svg>
      <figcaption className={styles.mapSide}>
        <Legend map={map} />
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
