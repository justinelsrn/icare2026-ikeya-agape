/* Formatting and wording for the printed LDRRMF plan advisory. Amounts come straight from POST /advise:
   these helpers only choose how a value is written (full pesos in figure tables, one decimal ₱M/₱B
   elsewhere) and replace sentences the document already states elsewhere with cross-references. */

import type { Action, AdviseResponse, Check, CheckStatus, FitLabel, LguHeader } from "@/lib/api/types";
import { compactPHP } from "@/lib/design/tokens";
import { formatPHPFull } from "@/lib/format";
import { hazardLabel } from "@/lib/plan";

/** Full pesos with separators, e.g. "₱323,026,315". */
export const pesoFull = formatPHPFull;

/** One-decimal millions or billions, e.g. "₱323.0M", "₱6.5B". */
export const pesoShort = compactPHP;

/** A share without a trailing ".0", e.g. "30%", "24.5%". */
export function sharePct(value: number): string {
  return `${Number(value.toFixed(1))}%`;
}

/** "flood", "flood and landslide", "flood, landslide and storm surge". */
export function joinHazards(hazards: string[]): string {
  const labels = hazards.map(hazardLabel);
  return labels.length > 1 ? `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}` : (labels[0] ?? "");
}

/** Section 5 heading, e.g. "What the 70% fund can go into: structural works for flood". */
export function interventionHeading(hazards: string[]): string {
  const text = joinHazards(hazards);
  return text ? `What the 70% fund can go into: structural works for ${text}` : "What the 70% fund can go into: structural works";
}

/** Hazards an option also covers beyond those in the section heading, e.g. "storm surge" for a revetment. */
export function extraHazards(optionHazards: string[], selected: string[]): string | null {
  const extra = optionHazards.filter((h) => !selected.includes(h));
  return extra.length ? joinHazards(extra) : null;
}

/** "NCR · Third District" for NCR cities (the province field holds the district), else "Region · Province". */
export function placeLine(lgu: Pick<LguHeader, "province" | "region"> | undefined): string | null {
  if (!lgu) return null;
  if (lgu.province.startsWith("NCR")) return lgu.province.split(", ").join(" · ");
  return lgu.province ? `${lgu.region} · ${lgu.province}` : lgu.region;
}

/** Allocation area without the share the table already shows, e.g. "Quick Response Fund (30%)" → "Quick Response Fund". */
export function areaName(area: string): string {
  return area.replace(/\s*\(\d+(\.\d+)?%\)$/, "");
}

export const isQrf = (area: string) => area.startsWith("Quick Response Fund");

/* ---------- Status vocabulary (one set, used everywhere in the document) ---------- */

export type StatusTone = "meets" | "floor" | "below" | "review" | "none";

export const STATUS: Record<StatusTone, string> = {
  meets: "Meets",
  floor: "At the floor",
  below: "Below floor",
  review: "Review",
  none: "No data",
};

const TONE_BY_CHECK: Record<CheckStatus, StatusTone> = {
  pass: "meets",
  above: "meets",
  at_floor: "floor",
  below: "below",
  check: "review",
  flag: "review",
  info: "none",
  no_data: "none",
};

export function checkTone(status: CheckStatus | string): StatusTone {
  return TONE_BY_CHECK[status as CheckStatus] ?? "none";
}

/* ---------- Fit ---------- */

export const FIT_LABEL: Record<FitLabel, { short: string; legend: string }> = {
  fits_ldrrmf: { short: "Fits", legend: "Fits within the LDRRMF allocation" },
  needs_co_financing: { short: "Co-finance", legend: "the work needs co-financing beyond the LDRRMF" },
  national_scale: { short: "National", legend: "the work is national in scale, so coordinate it with DPWH" },
};

/* ---------- Cross-referenced wording ---------- */

// Section 2 states that 5% is a floor once, so the actions drop the API's lead-in to it.
const FLOOR_NOT_TARGET = /^RA 10121 sets 5% as a floor(, not a target:|\.)\s*/;
const BEST_FIT_ACTION = /^(.+) \(median ₱[\d.,]+[KMB]?\) fits the mitigation budget\.$/;
const QRF_STANDING_ACTION = "Keep the Quick Response Fund at 30% of the LDRRMF for relief and recovery.";

const capitalize = (text: string) => (text ? `${text[0].toUpperCase()}${text.slice(1)}` : text);

/**
 * The API's action sentence, made imperative, with figures the document already shows replaced by a
 * reference to the check or section that shows them. Any sentence not recognised is printed as sent.
 */
export function actionText(action: Action, checks: Check[]): string {
  const checkIndex = checks.findIndex((c) => c.next_step && action.text.startsWith(c.detail));
  if (checkIndex >= 0) {
    const step = capitalize(checks[checkIndex].next_step!.replace(FLOOR_NOT_TARGET, ""));
    return `${step} See check ${checkIndex + 1}.`;
  }
  const bestFit = BEST_FIT_ACTION.exec(action.text);
  if (bestFit) return `Prioritize ${bestFit[1]}; see section 5 for its cost and fit.`;
  const qrfIndex = checks.findIndex((c) => c.id === "P2");
  if (action.text === QRF_STANDING_ACTION && qrfIndex >= 0) {
    return `Keep the Quick Response Fund at 30% (see check ${qrfIndex + 1}) for relief and recovery.`;
  }
  return action.text;
}

/** Section 8 notes: the API's notes, with those stated in full elsewhere in the document cross-referenced. */
export function noteLines(advice: Pick<AdviseResponse, "notes">): string[] {
  const notes = advice.notes.map((note) => {
    // Section 1 says how the projection is made and to use the LFC estimate; the note keeps the definition.
    if (note.startsWith("Estimated revenue is projected")) {
      return "Annual Regular Income follows the RA 11964 IRR: realized regular-source revenue, including the NTA, from the Statement of Receipts and Expenditures submitted to BLGF.";
    }
    // The header already says "Advisory only, not a legal ruling."
    if (note.startsWith("Advisory only")) return "COA, DBM, DILG and the courts rule on compliance.";
    return note;
  });
  return [...new Set([...notes, "See section 3 for the basis of the thematic split and its caveat."])];
}
