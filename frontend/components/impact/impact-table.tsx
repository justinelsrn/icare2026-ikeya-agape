"use client";

import type { ReactNode } from "react";

import type { FloodZoneName, ImpactProject } from "@/lib/api/types";
import { formatPHP, MISSING } from "@/lib/format";
import { EMPTY_ENTRY, IMPACT_RATINGS, useImpactEntries, type ImpactEntry, type ImpactRating } from "@/lib/impact-entries";

import styles from "./impact.module.css";

const FLOOD_ZONE_LABELS: Record<FloodZoneName, string> = { none: "None", low: "Low", medium: "Medium", high: "High" };

const LABELS = {
  year: "Program year",
  cost: "Cost",
  completed: "Completed",
  zone: "Flood zone (modeled)",
  before: "Affected families before",
  after: "Affected families after",
  events: "Flood events since",
  rating: "Rating",
  reference: "Assessment link or reference",
} as const;

// Dates are plain YYYY-MM-DD, so they are read and written as UTC to keep the day.
const dateFormat = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "UTC" });

/** A table cell; its label is only shown in the compact (card) layout, where the header row is hidden. */
function Cell({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <td data-label={label} className={className}>
      {children}
    </td>
  );
}

/** A form control on screen; its value, underlined, in print. */
function Field({ value, children }: { value: string; children: ReactNode }) {
  return (
    <>
      <span className="no-print">{children}</span>
      <span className={styles.printValue} aria-hidden="true">
        {value}
      </span>
    </>
  );
}

type FieldProps = { label: string; contractId: string; value: string; onChange: (value: string) => void };

function CountField({ label, contractId, value, onChange }: FieldProps) {
  return (
    <Field value={value}>
      <input
        className={styles.input}
        inputMode="numeric"
        maxLength={7}
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, ""))}
        aria-label={`${label}, contract ${contractId}`}
      />
    </Field>
  );
}

function TextField({ label, contractId, value, onChange }: FieldProps) {
  return (
    <Field value={value}>
      <input
        className={styles.input}
        maxLength={300}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={`${label}, contract ${contractId}`}
      />
    </Field>
  );
}

function RatingField({ contractId, value, onChange }: { contractId: string; value: ImpactRating; onChange: (value: ImpactRating) => void }) {
  return (
    <Field value={IMPACT_RATINGS[value]}>
      <select
        className={styles.input}
        value={value}
        onChange={(event) => onChange(event.target.value as ImpactRating)}
        aria-label={`${LABELS.rating}, contract ${contractId}`}
      >
        {Object.entries(IMPACT_RATINGS).map(([rating, label]) => (
          <option key={rating} value={rating}>
            {label}
          </option>
        ))}
      </select>
    </Field>
  );
}

function ProjectRow({
  project,
  entry,
  onChange,
}: {
  project: ImpactProject;
  entry: ImpactEntry;
  onChange: (change: Partial<ImpactEntry>) => void;
}) {
  const id = project.contract_id;
  return (
    <tr>
      <th scope="row">
        {project.type}
        <span className={styles.secondary}>{id}</span>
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
      <Cell label={LABELS.before}>
        <CountField label={LABELS.before} contractId={id} value={entry.familiesBefore} onChange={(familiesBefore) => onChange({ familiesBefore })} />
      </Cell>
      <Cell label={LABELS.after}>
        <CountField label={LABELS.after} contractId={id} value={entry.familiesAfter} onChange={(familiesAfter) => onChange({ familiesAfter })} />
      </Cell>
      <Cell label={LABELS.events}>
        <CountField label={LABELS.events} contractId={id} value={entry.floodEvents} onChange={(floodEvents) => onChange({ floodEvents })} />
      </Cell>
      <Cell label={LABELS.rating}>
        <RatingField contractId={id} value={entry.rating} onChange={(rating) => onChange({ rating })} />
      </Cell>
      <Cell label={LABELS.reference} className={styles.reference}>
        <TextField label={LABELS.reference} contractId={id} value={entry.reference} onChange={(reference) => onChange({ reference })} />
      </Cell>
    </tr>
  );
}

// Percent widths for the document layout: planner columns get room to write in.
const COLUMN_WIDTHS = [15, 7.5, 7.5, 10, 8, 7.5, 7.5, 7, 15, 15];

/** DPWH records with the planners' own columns beside them, editable on screen. */
export function ImpactTable({ psgc, projects }: { psgc: string; projects: ImpactProject[] }) {
  const { entries, update } = useImpactEntries(psgc);
  return (
    <div className={styles.tableScroll}>
      <table className={styles.table}>
        <colgroup>
          {COLUMN_WIDTHS.map((width, i) => (
            <col key={i} style={{ width: `${width}%` }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th scope="colgroup" colSpan={5}>DPWH record</th>
            <th scope="colgroup" colSpan={5}>Recorded by the LGU</th>
          </tr>
          <tr>
            <th scope="col">Type of work</th>
            {Object.values(LABELS).map((label) => (
              <th key={label} scope="col">{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {projects.map((project) => (
            <ProjectRow
              key={project.contract_id}
              project={project}
              entry={entries[project.contract_id] ?? EMPTY_ENTRY}
              onChange={(change) => update(project.contract_id, change)}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
