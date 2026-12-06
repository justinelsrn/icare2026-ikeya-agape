import type { ReactNode } from "react";
import { SCALE_COLORS, compactPHP, toScaleClass, type Status } from "@/lib/design/tokens";
import { Icon, StatusPill, cn } from "./primitives";

/* ---------- KPI tile ---------- */
export function StatTile({
  label,
  value,
  unit,
  delta,
  hint,
  status,
  statusLabel,
}: {
  label: string;
  value: string;
  unit?: string;
  delta?: { text: string; direction: "up" | "down" | "flat"; good?: boolean };
  hint?: string;
  status?: Status;
  statusLabel?: string;
}) {
  return (
    <div className="rounded-[var(--radius-md)] border border-border bg-surface-2 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wide text-text-muted">{label}</p>
        {status ? <StatusPill status={status}>{statusLabel}</StatusPill> : null}
      </div>
      <p className="mt-2 text-2xl font-semibold text-text">
        <span className="num">{value}</span>
        {unit ? <span className="ml-1 text-sm font-normal text-text-muted">{unit}</span> : null}
      </p>
      {delta ? (
        <p
          className={cn(
            "mt-1 text-xs",
            delta.good === undefined ? "text-text-muted" : delta.good ? "text-pass" : "text-below",
          )}
        >
          {delta.direction === "up" ? "▲" : delta.direction === "down" ? "▼" : "■"} {delta.text}
        </p>
      ) : null}
      {hint ? <p className="mt-1 text-xs text-text-faint">{hint}</p> : null}
    </div>
  );
}

/* ---------- Compliance check row ---------- */
export function ComplianceRow({
  rule,
  detail,
  status,
  statusLabel,
  citation,
  citationText,
  nextStep,
}: {
  rule: string;
  detail: ReactNode;
  status: Status;
  /** Overrides the pill's default wording, e.g. "Check split". */
  statusLabel?: string;
  /** Short legal basis, e.g. "RA 10121, Sec. 21"; omitted for checks without one. */
  citation?: string;
  /** Full text of the provision, shown on hover. */
  citationText?: string;
  nextStep?: string | null;
}) {
  return (
    <div className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 border-b border-border py-3 last:border-b-0">
      <p className="text-sm font-semibold text-text">{rule}</p>
      <StatusPill status={status}>{statusLabel}</StatusPill>
      <p className="col-span-2 text-sm text-text-muted">{detail}</p>
      {nextStep ? (
        <p className="col-span-2 flex items-start gap-1.5 text-sm text-text">
          <Icon name="arrow-right" className="mt-0.5 text-accent" />
          {nextStep}
        </p>
      ) : null}
      {citation ? (
        <p className="col-span-2 text-2xs text-text-faint">
          Legal basis:{" "}
          <span title={citationText} className={citationText ? "cursor-help underline decoration-dotted" : undefined}>
            {citation}
          </span>
        </p>
      ) : null}
    </div>
  );
}

/* ---------- Indicator table ---------- */
export type IndicatorRow = { indicator: string; raw: string; score: number | null; quintile: number | null; year?: string };

export function IndicatorTable({
  rows,
  caption,
  showScores = true,
}: {
  rows: IndicatorRow[];
  caption: string;
  /** Hide the score and quintile columns for raw-value lists (e.g. hazard shares). */
  showScores?: boolean;
}) {
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr className="border-b border-border text-left text-2xs uppercase tracking-wide text-text-faint">
          <th className="py-2 font-medium">Indicator</th>
          <th className="py-2 text-right font-medium">Value</th>
          {showScores ? (
            <>
              <th className="py-2 text-right font-medium">Score</th>
              <th className="py-2 text-right font-medium">Quintile</th>
            </>
          ) : null}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const c = toScaleClass(r.score);
          return (
            <tr key={r.indicator} className="border-b border-border/60 last:border-b-0">
              <td className="py-2 pr-2 text-text">
                {r.indicator}
                {r.year ? <span className="ml-1 text-2xs text-text-faint">{r.year}</span> : null}
              </td>
              <td className="num py-2 text-right text-text-muted">{r.raw}</td>
              {showScores ? (
                <>
                  <td className="py-2 text-right">
                    <span className="num inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm" style={{ background: SCALE_COLORS[c] }} aria-hidden />
                      {r.score == null ? "—" : Number.isInteger(r.score) ? r.score : r.score.toFixed(1)}
                    </span>
                  </td>
                  <td className="num py-2 text-right text-text-muted">{r.quintile ?? "—"}</td>
                </>
              ) : null}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/* ---------- Ranked bar list (selected LGU highlighted) ---------- */
export function RankedBarList({
  rows,
  max,
  selectedId,
  format = (v) => v.toFixed(1),
  onSelect,
}: {
  rows: Array<{ id: string; label: string; value: number; scale?: number | null }>;
  max: number;
  selectedId?: string;
  format?: (v: number) => string;
  onSelect?: (id: string) => void;
}) {
  return (
    <ul className="space-y-1.5">
      {rows.map((r) => {
        const sel = r.id === selectedId;
        const c = toScaleClass(r.scale ?? null);
        return (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => onSelect?.(r.id)}
              className={cn(
                "grid w-full grid-cols-[9rem_1fr_3.5rem] items-center gap-2 rounded px-1 py-0.5 text-left text-xs",
                sel ? "bg-accent-soft" : "hover:bg-surface-3",
              )}
              aria-current={sel ? "true" : undefined}
            >
              <span className={cn("truncate", sel ? "font-semibold text-accent" : "text-text-muted")}>{r.label}</span>
              <span className="h-3 rounded-sm bg-surface-3">
                <span
                  className={cn("block h-3 rounded-sm", sel && "ring-2 ring-accent")}
                  style={{ width: `${Math.max(2, (r.value / max) * 100)}%`, background: SCALE_COLORS[c] }}
                />
              </span>
              <span className="num text-right text-text">{format(r.value)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/* ---------- Allocation bar (70/30 split, thematic areas) ---------- */
export function AllocationBar({
  total,
  parts,
  format = compactPHP,
  ariaLabel = "Allocation split",
}: {
  total: number;
  parts: Array<{ label: string; amount: number; color: string; note?: string }>;
  /** Peso format: compact in panels (default), in full on the printed advisory. */
  format?: (amount: number) => string;
  ariaLabel?: string;
}) {
  return (
    <div>
      <div className="flex h-6 w-full overflow-hidden rounded-[var(--radius-sm)]" role="img" aria-label={ariaLabel}>
        {parts.map((p) => (
          <div
            key={p.label}
            style={{ width: `${(p.amount / total) * 100}%`, background: p.color, boxShadow: "inset 0 0 0 1px var(--scale-outline)" }}
            title={p.label}
          />
        ))}
      </div>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {parts.map((p) => (
          <li key={p.label} className="flex items-start gap-2 text-sm">
            <span className="mt-1 h-3 w-3 shrink-0 rounded-sm" style={{ background: p.color }} aria-hidden />
            <span>
              <span className="text-text">{p.label}</span>{" "}
              <span className="num text-text-muted">
                {format(p.amount)} · {((p.amount / total) * 100).toFixed(1).replace(/\.0$/, "")}%
              </span>
              {p.note ? <span className="block text-2xs text-text-faint">{p.note}</span> : null}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- Advisory action item ---------- */
export function ActionItem({
  priority,
  action,
  why,
  citation,
  citationText,
}: {
  priority: number;
  action: string;
  why?: string;
  /** Short legal basis; `citationText` (the provision) is shown on hover. */
  citation?: string;
  citationText?: string;
}) {
  return (
    <li className="flex gap-3 rounded-[var(--radius-md)] border border-border bg-surface-2 p-3">
      <span className="num grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
        {priority}
      </span>
      <div>
        <p className="text-sm font-semibold text-text">{action}</p>
        {why ? <p className="mt-0.5 text-sm text-text-muted">{why}</p> : null}
        {citation ? (
          <p className="mt-1 text-2xs text-text-faint">
            Basis:{" "}
            <span title={citationText} className={citationText ? "cursor-help underline decoration-dotted" : undefined}>
              {citation}
            </span>
          </p>
        ) : null}
      </div>
    </li>
  );
}
