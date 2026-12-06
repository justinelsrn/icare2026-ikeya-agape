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
