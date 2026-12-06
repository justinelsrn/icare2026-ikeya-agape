"use client";

import { InfoTooltip, LabeledSelect, Skeleton, YearSlider } from "@/components/ui";
import type { MetricInfo } from "@/lib/api/types";

/** Metric switcher plus, for yearly finance metrics, the fiscal-year slider. */
export function MetricControls({
  metrics,
  metric,
  year,
  onMetricChange,
  onYearChange,
}: {
  metrics: MetricInfo[] | undefined;
  metric: MetricInfo | undefined;
  year: number | null;
  onMetricChange: (key: string) => void;
  onYearChange: (year: number) => void;
}) {
  if (!metrics || !metric) {
    return (
      <div className="glass space-y-2 rounded-[var(--radius-lg)] p-3.5">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }

  const options = metrics.map((m) => ({ value: m.key, label: m.coverage === "ncr" ? `${m.label} (Metro Manila)` : m.label }));
  const years = metric.years;

  return (
    <div className="glass space-y-3 rounded-[var(--radius-lg)] p-3.5">
      <div className="flex items-end gap-1">
        <LabeledSelect label="Map metric" value={metric.key} options={options} onChange={onMetricChange} className="flex-1" />
        <div className="pb-2.5">
          <InfoTooltip label={metric.label}>{metric.description}</InfoTooltip>
        </div>
      </div>
      {years.length && year != null ? (
        <YearSlider value={year} min={years[0]} max={years[years.length - 1]} onChange={onYearChange} />
      ) : null}
    </div>
  );
}
