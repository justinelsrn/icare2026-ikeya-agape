/* Small printable pieces of the advisory: status marks and the patterned allocation bar. Drawn as inline
   SVG, which prints even when the browser's "Background graphics" option is off. */

import { type ReactNode, useId } from "react";

import type { AllocationLine } from "@/lib/api/types";

import { areaName, isQrf, sharePct, STATUS, type StatusTone } from "./advisory-format";
import styles from "./advisory.module.css";

/* ---------- Status: a distinct shape per outcome, always next to its word ---------- */

const STATUS_ICON: Record<StatusTone, ReactNode> = {
  // Circle with a check
  meets: (
    <>
      <circle cx="6" cy="6" r="5.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M3.4 6.2 5.2 8l3.4-3.6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  // Circle with a level line
  floor: (
    <>
      <circle cx="6" cy="6" r="5.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M3.3 6h5.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </>
  ),
  // Downward triangle, filled
  below: <path d="M.8 1.5h10.4L6 10.8Z" fill="currentColor" />,
  // Diamond with an exclamation mark
  review: (
    <>
      <path d="M6 .7 11.3 6 6 11.3.7 6Z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M6 3.4v3.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="6" cy="8.5" r=".8" fill="currentColor" />
    </>
  ),
  // Dashed circle
  none: <circle cx="6" cy="6" r="5" fill="none" stroke="currentColor" strokeWidth="1.3" strokeDasharray="2 1.6" />,
};

export function StatusMark({ tone }: { tone: StatusTone }) {
  return (
    <span className={styles.status} data-tone={tone}>
      <svg viewBox="0 0 12 12" width="9" height="9" aria-hidden="true" className={styles.statusIcon}>
        {STATUS_ICON[tone]}
      </svg>
      {STATUS[tone]}
    </span>
  );
}

/* ---------- Allocation patterns: distinguishable in greyscale, AGAPe slate and sand only ---------- */

type Fill = { kind: "solid" | "hatch" | "dots" | "lines" | "cross"; ink: string; paper: string };

const FILLS: Record<string, Fill> = {
  qrf: { kind: "solid", ink: "#1b2632", paper: "#1b2632" },
  "Prevention and mitigation": { kind: "hatch", ink: "#2c3b4d", paper: "#e6dfd2" },
  Preparedness: { kind: "dots", ink: "#2c3b4d", paper: "#f6f2eb" },
  "Rehabilitation and recovery": { kind: "lines", ink: "#7a8594", paper: "#ffffff" },
};
const OTHER_FILL: Fill = { kind: "cross", ink: "#7a8594", paper: "#ffffff" };

function fillFor(area: string): Fill {
  return isQrf(area) ? FILLS.qrf : (FILLS[area] ?? OTHER_FILL);
}

function PatternDef({ id, fill }: { id: string; fill: Fill }) {
  return (
    <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse">
      <rect width="6" height="6" fill={fill.paper} />
      {fill.kind === "hatch" ? <path d="M-1 7 7-1M-1 1l2-2M5 7l2-2" stroke={fill.ink} strokeWidth="1.1" /> : null}
      {fill.kind === "dots" ? <circle cx="3" cy="3" r="1.1" fill={fill.ink} /> : null}
      {fill.kind === "lines" ? <path d="M0 3h6" stroke={fill.ink} strokeWidth="1" /> : null}
      {fill.kind === "cross" ? <path d="M3 0v6M0 3h6" stroke={fill.ink} strokeWidth=".8" /> : null}
    </pattern>
  );
}

/** A filled rectangle that stretches to its box; the pattern tiles instead of scaling. */
function PatternBlock({ area, className }: { area: string; className: string }) {
  const id = `fill${useId().replace(/[^\w-]/g, "")}`; // plain id: it is referenced from url(#…)
  const fill = fillFor(area);
  return (
    <svg className={className} aria-hidden="true">
      <defs>
        <PatternDef id={id} fill={fill} />
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

/** Key swatch for the allocation table, matching the bar segment. */
export function Swatch({ area }: { area: string }) {
  return <PatternBlock area={area} className={styles.swatch} />;
}

/** Horizontal bar with each segment labelled directly beneath it (name and share), no separate legend.
    Hidden from screen readers: the allocation table that follows carries the same figures. */
export function AllocationBar({ lines }: { lines: AllocationLine[] }) {
  const total = lines.reduce((sum, line) => sum + line.share_pct, 0) || 1;
  return (
    <div className={styles.bar} aria-hidden="true">
      {lines.map((line) => (
        <div key={line.area} className={styles.barSegment} style={{ width: `${(line.share_pct / total) * 100}%` }}>
          <PatternBlock area={line.area} className={styles.barFill} />
          <span className={styles.barLabel}>
            {areaName(line.area)}
            <span className={styles.barShare}>{sharePct(line.share_pct)}</span>
          </span>
        </div>
      ))}
    </div>
  );
}
