/* LDRRMF plan inputs for POST /advise: defaults, URL encoding (?fy=&rev=&total=&qrf=&tf=&hz=), and the
   form draft <-> inputs conversion. A null number means "let the API use its default". */

import { api } from "@/lib/api/client";
import type { AdviseRequest, AdviseResponse, Hazard, Policy } from "@/lib/api/types";

export type PlanInputs = {
  fiscalYear: number;
  /** Estimated regular revenue; null = the API's projection from actual ARI. */
  revenue: number | null;
  /** Proposed LDRRMF; null = the 5% floor. */
  total: number | null;
  /** Proposed Quick Response Fund; null = 30% of the total. */
  qrf: number | null;
  /** Unexpended LDRRMF in the special trust fund; null = not entered. */
  trustFund: number | null;
  /** Hazards the plan covers; null = the hazards the NOAH maps show for this LGU (chosen by the API). */
  hazards: Hazard[] | null;
};

export const HAZARD_OPTIONS: ReadonlyArray<{ value: Hazard; label: string }> = [
  { value: "flood", label: "Flood" },
  { value: "landslide", label: "Landslide" },
  { value: "storm_surge", label: "Storm surge" },
];

export const DEFAULT_PLAN_INPUTS: PlanInputs = {
  fiscalYear: 2027,
  revenue: null,
  total: null,
  qrf: null,
  trustFund: null,
  hazards: null,
};

/** The policy shares the form's defaults and the default QRF are derived from (GET /policy). */
export type PlanPolicy = Pick<Policy, "ldrrmf_floor_pct" | "qrf_share_pct">;

const FISCAL_YEAR_RANGE = { min: 2020, max: 2035 } as const;

export function hazardLabel(hazard: string): string {
  return HAZARD_OPTIONS.find((o) => o.value === hazard)?.label.toLowerCase() ?? hazard.replace(/_/g, " ");
}

/* ---------- URL ---------- */

type SearchParamsLike = URLSearchParams | Record<string, string | string[] | undefined>;

function readParam(params: SearchParamsLike, key: string): string | undefined {
  if (params instanceof URLSearchParams) return params.get(key) ?? undefined;
  const value = params[key];
  return Array.isArray(value) ? value[0] : value;
}

function parseAmount(raw: string | undefined): number | null {
  if (!raw) return null;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function isHazard(value: string): value is Hazard {
  return HAZARD_OPTIONS.some((o) => o.value === value);
}

/** Lenient parse: anything missing or invalid falls back to the default, so an edited link still opens. */
export function planInputsFromSearchParams(params: SearchParamsLike): PlanInputs {
  const year = Number.parseInt(readParam(params, "fy") ?? "", 10);
  const hazards = (readParam(params, "hz") ?? "").split(",").filter(isHazard);
  return {
    fiscalYear: year >= FISCAL_YEAR_RANGE.min && year <= FISCAL_YEAR_RANGE.max ? year : DEFAULT_PLAN_INPUTS.fiscalYear,
    revenue: parseAmount(readParam(params, "rev")) || null, // revenue must be > 0
    total: parseAmount(readParam(params, "total")),
    qrf: parseAmount(readParam(params, "qrf")),
    trustFund: parseAmount(readParam(params, "tf")),
    hazards: hazards.length ? [...new Set(hazards)] : null,
  };
}

export function planInputsToSearchParams(inputs: PlanInputs): URLSearchParams {
  const amount = (value: number | null) => (value == null ? "" : String(Math.round(value)));
  return new URLSearchParams({
    fy: String(inputs.fiscalYear),
    rev: amount(inputs.revenue),
    total: amount(inputs.total),
    qrf: amount(inputs.qrf),
    tf: amount(inputs.trustFund),
    hz: inputs.hazards?.join(",") ?? "",
  });
}

/** Printable advisory for these inputs; a saved link reopens the same advisory. */
export function advisoryHref(psgc: string, inputs: PlanInputs): string {
  return `/lgu/${psgc}/plan?${planInputsToSearchParams(inputs)}`;
}

/* ---------- Form draft ---------- */

export type AmountField = "revenue" | "total" | "qrf" | "trustFund";

/** Raw form state. An amount of null shows its default and follows it; "" is a field the user cleared. */
export type PlanDraft = {
  fiscalYear: string;
  amounts: Record<AmountField, string | null>;
  /** null = follow the hazards the maps show, until the user ticks or unticks one. */
  hazards: Hazard[] | null;
};

export type DraftErrors = Partial<Record<AmountField | "fiscalYear" | "hazards", string>>;

export const EMPTY_DRAFT: PlanDraft = {
  fiscalYear: String(DEFAULT_PLAN_INPUTS.fiscalYear),
  amounts: { revenue: null, total: null, qrf: null, trustFund: null },
  hazards: DEFAULT_PLAN_INPUTS.hazards,
};

/** The Improve form and the last plan checked. Held by the LGU panel so switching tabs keeps both. */
export type PlanState = { draft: PlanDraft; checked: PlanInputs };

export const EMPTY_PLAN_STATE: PlanState = { draft: EMPTY_DRAFT, checked: DEFAULT_PLAN_INPUTS };

/** Accepts "1,250,000", "₱1250000" or "1250000.50". */
function parseDraftAmount(raw: string | null): number | null | "invalid" {
  if (raw == null || raw.trim() === "") return null;
  const value = Number(raw.replace(/[₱,\s]/g, ""));
  return Number.isFinite(value) && value >= 0 ? value : "invalid";
}

/** Validates the form and converts it to inputs. Empty amounts fall back to the API defaults. */
export function draftToInputs(draft: PlanDraft): { inputs: PlanInputs | null; errors: DraftErrors } {
  const errors: DraftErrors = {};
  const year = Number(draft.fiscalYear);
  if (!Number.isInteger(year) || year < FISCAL_YEAR_RANGE.min || year > FISCAL_YEAR_RANGE.max) {
    errors.fiscalYear = `Enter a year from ${FISCAL_YEAR_RANGE.min} to ${FISCAL_YEAR_RANGE.max}.`;
  }
  const amounts = {} as Record<AmountField, number | null>;
  for (const field of Object.keys(draft.amounts) as AmountField[]) {
    const value = parseDraftAmount(draft.amounts[field]);
    if (value === "invalid") errors[field] = "Enter an amount of 0 or more.";
    else amounts[field] = value;
  }
  if (amounts.revenue === 0) errors.revenue = "Revenue must be more than 0, or leave it empty to use the projection.";
  if (draft.hazards?.length === 0) errors.hazards = "Pick at least one hazard.";

  if (Object.keys(errors).length) return { inputs: null, errors };
  return { inputs: { fiscalYear: year, ...amounts, hazards: draft.hazards }, errors };
}

/** Values the form shows for fields that follow their default, derived the same way the API does (none until the policy loads). */
export function draftDefaults(
  draft: PlanDraft,
  projectedRevenue: number | null,
  policy: PlanPolicy | undefined,
): Record<AmountField, number | null> {
  const typed = (field: AmountField) => {
    const value = parseDraftAmount(draft.amounts[field]);
    return typeof value === "number" ? value : null;
  };
  const revenue = typed("revenue") ?? projectedRevenue;
  const floorTotal = revenue == null || !policy ? null : (revenue * policy.ldrrmf_floor_pct) / 100;
  const total = typed("total") ?? floorTotal;
  const qrf = total == null || !policy ? null : (total * policy.qrf_share_pct) / 100;
  return { revenue: projectedRevenue, total: floorTotal, qrf, trustFund: null };
}

/* ---------- Request ---------- */

function toRequest(psgc: string, inputs: PlanInputs): AdviseRequest {
  return {
    psgc,
    fiscal_year: inputs.fiscalYear,
    est_regular_revenue: inputs.revenue,
    proposed_total: inputs.total,
    proposed_qrf: inputs.qrf,
    trust_fund_balance: inputs.trustFund,
    hazards: inputs.hazards ?? undefined,
  };
}

/**
 * Runs /advise for a plan. The API only checks the QRF when one is sent, so when the QRF is left to its
 * default (30% of the total) and the total is also a default, it asks once for the total, then again with the QRF.
 */
export async function fetchPlanAdvice(
  psgc: string,
  inputs: PlanInputs,
  policy: PlanPolicy,
  init?: RequestInit,
): Promise<AdviseResponse> {
  const qrfFor = (total: number) => (total * policy.qrf_share_pct) / 100;
  if (inputs.qrf != null) return api.advise(toRequest(psgc, inputs), init);
  if (inputs.total != null) return api.advise(toRequest(psgc, { ...inputs, qrf: qrfFor(inputs.total) }), init);
  const first = await api.advise(toRequest(psgc, inputs), init);
  if (first.proposed_total <= 0) return first;
  return api.advise(toRequest(psgc, { ...inputs, qrf: qrfFor(first.proposed_total) }), init);
}
