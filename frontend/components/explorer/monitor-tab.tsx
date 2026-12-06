"use client";

import {
  ComparisonLineChart,
  ComplianceRow,
  ExploratoryNote,
  StatTile,
  SourceCaption,
  type LineSeries,
} from "@/components/ui";
import { useMonitor, usePolicy } from "@/lib/api/hooks";
import type { ComparisonLevel, MonitorResponse, PeerComparison } from "@/lib/api/types";
import { checkDisplay } from "@/lib/checks";
import { formatPct, formatPHP } from "@/lib/format";
import { toSourceCaption } from "./sources";
import { ApiErrorState, SectionSkeleton } from "./api-state";
import { PanelSection, PanelNotes } from "./panel-section";

/** Comparison lines drawn against the LGU, in legend order. Province is left out to keep the chart readable. */
const COMPARISON_LINES: Array<{ level: ComparisonLevel; label: string; color: string }> = [
  { level: "peer_group", label: "Peer group median", color: "var(--series-peer)" },
  { level: "region", label: "Region median", color: "var(--series-region)" },
  { level: "national", label: "National median", color: "var(--series-national)" },
];

type YearlyField = "ldrrmf_share_ari_pct" | "fund70_utilization_pct";
type MedianField = "median_share_ari_pct" | "median_fund70_utilization_pct";

function trendSeries(data: MonitorResponse, years: number[], lguField: YearlyField, medianField: MedianField): LineSeries[] {
  const byYear = new Map(data.history.map((h) => [h.fiscal_year, h]));
  const lgu: LineSeries = {
    label: data.lgu.name.trim(),
    color: "var(--series-lgu)",
    values: years.map((y) => byYear.get(y)?.[lguField] ?? null),
  };
  const medians = COMPARISON_LINES.flatMap(({ level, label, color }) => {
    const rows = data.comparisons.filter((c) => c.level === level);
    if (!rows.length) return [];
    const byYearMedian = new Map(rows.map((c: PeerComparison) => [c.fiscal_year, c[medianField]]));
    return [{ label, color, dashed: true, values: years.map((y) => byYearMedian.get(y) ?? null) }];
  });
  return [lgu, ...medians];
}


/** MONITOR: latest-year figures, rule checks M1–M5 and 2018–2025 trends against comparison medians. */
export function MonitorTab({ psgc }: { psgc: string }) {
  const { data, error, isLoading } = useMonitor(psgc);
  const floorPct = usePolicy().data?.ldrrmf_floor_pct;
  if (error) return <ApiErrorState error={error} />;
  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <SectionSkeleton lines={2} />
        <SectionSkeleton lines={4} />
      </div>
    );
  }

  const latest = data.history.find((h) => h.fiscal_year === data.latest_year) ?? data.history.at(-1);
  const years = data.history.map((h) => h.fiscal_year);
  const peerGroup = data.comparisons.find((c) => c.level === "peer_group" && c.fiscal_year === data.latest_year);

  return (
    <div className="space-y-6">
      {latest ? (
        <PanelSection title={`Fiscal year ${latest.fiscal_year}`}>
          <div className="grid grid-cols-2 gap-2">
            <StatTile label="Regular income" value={formatPHP(latest.ari)} hint="Actual Annual Regular Income (ARI)" />
            <StatTile
              label="LDRRMF"
              value={formatPHP(latest.ldrrmf_approp)}
              hint={`${formatPct(latest.ldrrmf_share_ari_pct)} of regular income.${floorPct ? ` Rule: ${floorPct}%` : ""}`}
              status={checkDisplay(latest.check_floor).status}
              statusLabel={checkDisplay(latest.check_floor).label}
            />
            <StatTile label="Unspent LDRRMF" value={formatPHP(latest.unspent)} hint="Carried to the special trust fund" />
            <StatTile
              label="70% fund spent"
              value={formatPct(latest.fund70_utilization_pct, 0)}
              hint={`${formatPHP(latest.fund70_spent)} of ${formatPHP(latest.fund70_approp)}`}
            />
          </div>
        </PanelSection>
      ) : null}

      <PanelSection title="Rule checks">
        <div>
          {data.checks.map((check) => {
            const display = checkDisplay(check.status);
            return (
              <ComplianceRow
                key={check.id}
                rule={check.rule}
                detail={check.detail}
                status={display.status}
                statusLabel={display.label}
                nextStep={check.next_step}
                citation={check.citation?.code}
                citationText={check.citation?.text}
              />
            );
          })}
        </div>
      </PanelSection>

      {years.length > 1 ? (
        <PanelSection
          title={`Trends ${years[0]}–${years[years.length - 1]}`}
          description={peerGroup ? `Peer group: ${peerGroup.area} (${peerGroup.n_lgus} LGUs in ${peerGroup.fiscal_year}).` : undefined}
        >
          <div className="space-y-5">
            <div>
              <p className="mb-1 text-xs font-medium text-text-muted">LDRRMF as a share of regular income</p>
              <ComparisonLineChart
                years={years}
                series={trendSeries(data, years, "ldrrmf_share_ari_pct", "median_share_ari_pct")}
                format={(v) => formatPct(v, 0)}
                reference={floorPct ? { value: floorPct, label: `${floorPct}% rule` } : undefined}
                ariaLabel="LDRRMF share of regular income by year, with peer group, region and national medians"
              />
            </div>
            <div>
              <p className="mb-1 text-xs font-medium text-text-muted">Share of the 70% fund spent</p>
              <ComparisonLineChart
                years={years}
                series={trendSeries(data, years, "fund70_utilization_pct", "median_fund70_utilization_pct")}
                format={(v) => formatPct(v, 0)}
                ariaLabel="Share of the 70% mitigation and preparedness fund spent by year, with comparison medians"
              />
            </div>
          </div>
          <ExploratoryNote />
        </PanelSection>
      ) : null}

      <PanelNotes notes={data.notes} />
      <SourceCaption sources={data.sources.map(toSourceCaption)} />
    </div>
  );
}
