/* Display rules for map metrics: defaults, map extents, value formatting and legend wording.
   The metric list itself comes from GET /map/metrics; only presentation lives here. */

import type { LngLatBoundsLike } from "maplibre-gl";
import type { MetricInfo } from "@/lib/api/types";
import { compactPHP, type ScaleClass } from "@/lib/design/tokens";

export const DEFAULT_METRIC = "compliance";

/** Whole country, and Metro Manila for the NCR-only pilot metrics (hazard, exposure, risk). */
export const PHILIPPINES_BOUNDS: LngLatBoundsLike = [116.9, 4.5, 126.7, 21.2];
export const NCR_BOUNDS: LngLatBoundsLike = [120.9, 14.34, 121.14, 14.79];

/** The 5% floor check encodes above / at_floor / below as classes 1 / 3 / 5 (backend map_metrics.py). */
const COMPLIANCE_CLASS_LABELS: Partial<Record<ScaleClass, string>> = {
  1: "Above the floor",
  3: "At the floor (4.75–5.25%)",
  5: "Below the floor",
};

/** Legend labels that replace "Very low … Very high" where a metric's classes mean something specific. */
export function classLabelsFor(metric: Pick<MetricInfo, "key">): Partial<Record<ScaleClass, string>> | undefined {
  return metric.key === "compliance" ? COMPLIANCE_CLASS_LABELS : undefined;
}

/*
 * Metrics where a LOW value is the concern (disaster-fund share, 70% fund spent): class 1 holds the highest
 * values. "1 Very low … 5 Very high" would read as the value's level, so these name the fifth and the concern.
 */
const FIFTHS_LOW_IS_CONCERN: Record<ScaleClass, string> = {
  1: "Highest fifth · least concern",
  2: "Second-highest fifth",
  3: "Middle fifth",
  4: "Second-lowest fifth",
  5: "Lowest fifth · most concern",
};

/** Tooltip wording for the class of a low-is-concern metric, e.g. "Lowest fifth · most concern". */
export function fifthLabelFor(metric: Pick<MetricInfo, "low_is_concern">, scoreClass: number | null | undefined) {
  if (!metric.low_is_concern || scoreClass == null) return undefined;
  return FIFTHS_LOW_IS_CONCERN[scoreClass as ScaleClass];
}

type ClassRanges = Record<string, { min: number | null; max: number | null }>;

/** Concern wording for fixed bands; the middle band is the 5% check's "at the floor". */
const BAND_CONCERN: Record<ScaleClass, string> = {
  1: "least concern",
  2: "low concern",
  3: "at the floor",
  4: "high concern",
  5: "most concern",
};

/** Enough decimals that neighbouring quintile bounds differ (shares bunch near 5%, so they need two). */
function rangeDecimals(ranges: ClassRanges): number {
  const spread = (ranges["2"]?.max ?? 0) - (ranges["4"]?.min ?? 0);
  return spread < 1 ? 2 : spread < 10 ? 1 : 0;
}

/**
 * Legend labels with each class's value range for low-is-concern metrics. Fixed bands read
 * "> 6% · least concern" … "4–4.75% · high concern" … "< 4% · most concern"; yearly quintiles read
 * "≥ 95.97% · least concern", "80.61–95.93%", …, "< 40.84% · most concern". Undefined for other metrics.
 */
export function rangeLabelsFor(
  metric: Pick<MetricInfo, "low_is_concern" | "fixed_bands" | "unit">,
  ranges: ClassRanges | undefined,
): Partial<Record<ScaleClass, string>> | undefined {
  if (!metric.low_is_concern || !ranges || !Object.keys(ranges).length) return undefined;
  const suffix = metric.unit?.startsWith("%") ? "%" : "";
  const labels: Partial<Record<ScaleClass, string>> = {};

  if (metric.fixed_bands) {
    const fmt = (n: number) => `${Number(n.toFixed(2))}${suffix}`; // 4, 4.75, 5.25, 6
    for (const c of [1, 2, 3, 4, 5] as const) {
      const range = ranges[String(c)];
      if (!range) continue;
      const span =
        range.max == null ? `> ${fmt(range.min!)}` : range.min == null ? `< ${fmt(range.max)}` : `${fmt(range.min)}–${fmt(range.max)}`;
      labels[c] = `${span} · ${BAND_CONCERN[c]}`;
    }
    return labels;
  }

  const decimals = rangeDecimals(ranges);
  const fmt = (n: number | null) => `${(n ?? 0).toFixed(decimals)}${suffix}`;
  for (const c of [1, 2, 3, 4, 5] as const) {
    const range = ranges[String(c)];
    if (!range) continue;
    if (c === 1) labels[c] = `≥ ${fmt(range.min)} · least concern`;
    else if (c === 5) labels[c] = `< ${fmt(ranges["4"]?.min ?? range.max)} · most concern`;
    else labels[c] = `${fmt(range.min)}–${fmt(range.max)}`;
  }
  return labels;
}

/** Human-readable value with its unit, e.g. "4.6% of regular income", "₱12.3M", "At the floor (4.75–5.25%)". */
export function formatMetricValue(metric: Pick<MetricInfo, "key" | "unit">, value: number | null): string {
  if (value == null || Number.isNaN(value)) return "No data";
  if (metric.key === "compliance") return COMPLIANCE_CLASS_LABELS[value as ScaleClass] ?? "No data";
  const unit = metric.unit ?? "";
  if (unit === "PHP") return compactPHP(value);
  if (unit.startsWith("%")) return `${value.toFixed(1)}${unit}`;
  if (unit === "index") return value.toFixed(2);
  return value.toFixed(1);
}

/** Legend counts keyed by class, from the API's "1".."5" / "not_assessed" map. */
export function legendCounts(classCounts: Record<string, number>): Partial<Record<ScaleClass | "na", number>> {
  const counts: Partial<Record<ScaleClass | "na", number>> = { na: classCounts.not_assessed ?? 0 };
  for (const c of [1, 2, 3, 4, 5] as const) counts[c] = classCounts[String(c)] ?? 0;
  return counts;
}
