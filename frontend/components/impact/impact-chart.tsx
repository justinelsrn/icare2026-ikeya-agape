/* Completed works by flood level, split by type: one stacked bar per level. Segments are SVG sized in percent, so the
   bars fit the page and the panel alike and print even when the browser's "Background graphics" option is off. */

import type { FloodZoneName, FloodZoneWorks } from "@/lib/api/types";
import { formatPHP } from "@/lib/format";

import { CHART_NOTE, CHART_SOURCES, UNKNOWN_ZONE_NOTE } from "./impact-copy";
import { countMarkers, MarkerSwatch } from "./impact-markers";
import styles from "./impact.module.css";

const ZONE_LABELS: Record<FloodZoneName | "unknown", { label: string; detail?: string }> = {
  high: { label: "High", detail: "over 1.5 m" },
  medium: { label: "Medium", detail: "over 0.5 to 1.5 m" },
  low: { label: "Low", detail: "up to 0.5 m" },
  none: { label: "Outside the flood zone" },
  unknown: { label: "Unknown location or level" },
};

const MIN_LABELLED_SHARE = 6; // percent of the bar area a segment needs for its count to fit

const works = (n: number) => `${n.toLocaleString()} ${n === 1 ? "work" : "works"}`;

/** One bar; `scale` is the count that fills the whole width. */
function Bar({ zone, scale }: { zone: FloodZoneWorks; scale: number }) {
  const parts = countMarkers(zone.types);
  const share = (n: number) => (n / scale) * 100;
  const segments = parts.map(({ marker, count }, i) => ({
    marker,
    count,
    left: share(parts.slice(0, i).reduce((sum, part) => sum + part.count, 0)),
    width: share(count),
  }));
  const summary = parts.map(({ marker, count }) => `${marker.label} ${count}`).join(", ");
  return (
    <svg className={styles.bar} role="img" aria-label={summary || "No works"}>
      <line x1="0" x2="0" y1="0" y2="100%" className={styles.baseline} />
      {segments.map(({ marker, count, left, width }) => (
        <g key={marker.label}>
          <title>{`${marker.label}: ${works(count)}`}</title>
          <rect x={`${left}%`} width={`${width}%`} height="100%" fill={marker.color} stroke="#ffffff" strokeWidth="1.5" />
          {width >= MIN_LABELLED_SHARE ? (
            <text x={`${left + width / 2}%`} y="50%" dy="0.35em" textAnchor="middle" fill={marker.ink ?? "#ffffff"}>
              {count}
            </text>
          ) : null}
        </g>
      ))}
    </svg>
  );
}

export function ImpactChart({ zones, firstYear }: { zones: FloodZoneWorks[]; firstYear: number }) {
  const scale = Math.max(...zones.map((zone) => zone.count));
  const types = countMarkers(zones.flatMap((zone) => zone.types));
  return (
    <figure className={styles.chart}>
      <figcaption className={styles.chartTitle}>Works completed since {firstYear}, by flood level and type of work</figcaption>
      <ul className={styles.chartLegend}>
        {types.map(({ marker }) => (
          <li key={marker.label} className={styles.legendItem}>
            <MarkerSwatch marker={marker} className={styles.swatch} />
            {marker.label}
          </li>
        ))}
      </ul>
      <ul className={styles.bars}>
        {zones.map((zone) => {
          const key = zone.zone ?? "unknown";
          const { label, detail } = ZONE_LABELS[key];
          return (
            <li key={key} className={styles.barRow}>
              <span className={detail ? styles.barLabel : styles.barLabelMuted}>
                {label}
                {detail ? <span className={styles.secondary}>{detail}</span> : null}
              </span>
              <Bar zone={zone} scale={scale} />
              <span className={styles.barValue}>
                {works(zone.count)}
                <span className={styles.secondary}>{formatPHP(zone.cost)}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className={styles.note}>
        {CHART_NOTE} {zones.some((zone) => zone.zone === null) ? `${UNKNOWN_ZONE_NOTE} ` : null}
        {CHART_SOURCES}
      </p>
    </figure>
  );
}
