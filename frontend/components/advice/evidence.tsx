"use client";

/* Impact evidence (GET /evidence) shared by the Improve tab, the Evaluate tab and the printed advisory.
   Every estimate is the average effect of a project type, never a finding about one project or LGU. */

import { toSourceCaption } from "@/components/explorer/sources";
import { EvidenceCard, evidenceLabel, MethodDialog } from "@/components/ui";
import type { EvidenceItem } from "@/lib/api/types";

/** Pooled row in GET /evidence (all flood-control contract types together). */
export const POOLED_TYPE = "All flood-control works";

export const EVIDENCE_DISCLAIMER =
  "Average effect of each project type on families affected by typhoons and floods, from public data. Exploratory, not an audit of any project, LGU or contractor.";

export const SAKUNA_SOURCE = { label: "DSWD DROMIC via sakuna", license: "CC BY 4.0", href: "https://github.com/OrcaDS/sakuna" };

export function evidenceByType(items: EvidenceItem[] | undefined): Map<string, EvidenceItem> {
  return new Map((items ?? []).map((item) => [item.intervention_type, item]));
}

/** Pooled row first, then the project types A–Z. */
export function sortEvidence(items: EvidenceItem[]): EvidenceItem[] {
  return [...items].sort((a, b) =>
    a.intervention_type === POOLED_TYPE ? -1 : b.intervention_type === POOLED_TYPE ? 1 : a.intervention_type.localeCompare(b.intervention_type),
  );
}

function signedPct(value: number): string {
  return `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(0)}%`;
}

/** "−17% (95% CI −34% to +6%)", or null when there is no estimate. */
/** Effect and its 95% CI as separate strings, so narrow tables can put them on two lines. */
export function effectParts(item: EvidenceItem): { effect: string; ci: string | null } | null {
  if (item.effect_pct == null) return null;
  const ci = item.ci_low_pct != null && item.ci_high_pct != null ? `${signedPct(item.ci_low_pct)} to ${signedPct(item.ci_high_pct)}` : null;
  return { effect: signedPct(item.effect_pct), ci };
}

/** One line for tables and print, e.g. "No clear change (−17%, 95% CI −34% to +6%, 488 towns)". */
export function evidenceSummary(item: EvidenceItem): string {
  const label = evidenceLabel(item.verdict);
  if (item.effect_pct == null) return label;
  const ci = item.ci_low_pct != null && item.ci_high_pct != null ? `, 95% CI ${signedPct(item.ci_low_pct)} to ${signedPct(item.ci_high_pct)}` : "";
  return `${label} (${signedPct(item.effect_pct)}${ci}, ${item.n_treated_towns.toLocaleString()} towns)`;
}

export function EvidenceDetails({ item }: { item: EvidenceItem }) {
  return (
    <EvidenceCard
      type={item.intervention_type}
      verdict={item.verdict}
      verdictReason={item.verdict_reason}
      effectPct={item.effect_pct}
      ciLow={item.ci_low_pct}
      ciHigh={item.ci_high_pct}
      towns={item.n_treated_towns}
      controlTowns={item.n_control_towns}
      preTrendOk={item.pretrend_p == null || item.pretrend_p >= 0.05}
      preTrendP={item.pretrend_p}
      points={item.event_study.map((p) => ({ t: p.event_time, est: p.effect_pct, lo: p.ci_low_pct, hi: p.ci_high_pct }))}
      method={item.method}
      outcome={item.outcome}
      window={item.window}
      limits={item.limits}
      sources={item.sources.map(toSourceCaption)}
    />
  );
}

/** Evidence for one project type in a dialog; `item` null keeps it closed. */
export function EvidenceDialog({ item, onClose }: { item: EvidenceItem | null; onClose: () => void }) {
  return (
    <MethodDialog
      open={item != null}
      onOpenChange={(open) => !open && onClose()}
      title={item ? `Evidence: ${item.intervention_type}` : "Evidence"}
      description="Average effect of the project type across towns. Exploratory, not an audit."
    >
      {item ? <EvidenceDetails item={item} /> : null}
    </MethodDialog>
  );
}
