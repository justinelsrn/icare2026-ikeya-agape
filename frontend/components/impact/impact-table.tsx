import type { ReactNode } from "react";

import type { FloodZoneName, ImpactProject } from "@/lib/api/types";
import { formatPHP, MISSING } from "@/lib/format";

import styles from "./impact.module.css";

export const FLOOD_ZONE_LABELS: Record<FloodZoneName, string> = { none: "None", low: "Low", medium: "Medium", high: "High" };

const LABELS = {
  year: "Program year",
  cost: "Cost",
  completed: "Completed",
  zone: "Flood zone (modeled)",
} as const;

// Dates are plain YYYY-MM-DD, so they are read and written as UTC to keep the day.
export const dateFormat = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "UTC" });

/** A table cell; its label is only shown in the compact (card) layout, where the header row is hidden. */
function Cell({ label, children }: { label: string; children: ReactNode }) {
  return <td data-label={label}>{children}</td>;
}

function ProjectRow({ project }: { project: ImpactProject }) {
  return (
    <tr>
      <th scope="row">
        {project.type}
        <span className={styles.secondary}>{project.contract_id}</span>
        {project.location_verified ? null : <span className={styles.flag}>Location unverified</span>}
      </th>
      <Cell label={LABELS.year}>{project.program_year ?? MISSING}</Cell>
      <Cell label={LABELS.cost}>{formatPHP(project.cost)}</Cell>
      <Cell label={LABELS.completed}>
        {dateFormat.format(new Date(project.completed))}
        {project.on_time_pct != null ? (
          <span className={styles.secondary}>Type: {Math.round(project.on_time_pct)}% on time</span>
        ) : null}
      </Cell>
      <Cell label={LABELS.zone}>{project.flood_zone ? FLOOD_ZONE_LABELS[project.flood_zone] : MISSING}</Cell>
    </tr>
  );
}

// Percent widths for the document layout.
const COLUMN_WIDTHS = [34, 13, 15, 21, 17];

/** Completed works from the DPWH record. */
export function ImpactTable({ projects }: { projects: ImpactProject[] }) {
  return (
    <table className={styles.table}>
      <colgroup>
        {COLUMN_WIDTHS.map((width, i) => (
          <col key={i} style={{ width: `${width}%` }} />
        ))}
      </colgroup>
      <thead>
        <tr>
          <th scope="col">Type of work</th>
          {Object.values(LABELS).map((label) => (
            <th key={label} scope="col">{label}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {projects.map((project) => (
          <ProjectRow key={project.contract_id} project={project} />
        ))}
      </tbody>
    </table>
  );
}
