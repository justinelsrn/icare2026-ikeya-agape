"use client";

import {
  ComparisonLineChart,
  ComplianceRow,
  EmptyState,
  ExploratoryNote,
  StatTile,
  SourceCaption,
  type LineSeries,
} from "@/components/ui";
import { useMonitor, usePolicy } from "@/lib/api/hooks";
import type { ComparisonLevel, FinanceYear, MonitorResponse, PeerComparison } from "@/lib/api/types";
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


/** Spending reported as exactly ₱0 against a positive appropriation: possibly a reporting gap (API checks say so). */
function reportedZeroSpending(year: FinanceYear) {
  return year.fund70_spent === 0 && (year.fund70_approp ?? 0) > 0;
}

/**
 * MONITOR: figures and rule checks M1–M3 and M5 (M4 idle funds is off for now) for the map's fiscal year (the latest year when the metric has none),
 * and 2018–2025 trends against comparison medians with that year marked.
 */
export function MonitorTab({ psgc, year }: { psgc: string; year: number | null }) {
  const { data, error, isLoading } = useMonitor(psgc, year);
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

  const selected = data.history.find((h) => h.fiscal_year === data.year);
  const years = data.history.map((h) => h.fiscal_year);
  const peerGroups = data.comparisons.filter((c) => c.level === "peer_group");
  const peerGroup = peerGroups.find((c) => c.fiscal_year === data.year) ?? peerGroups.find((c) => c.fiscal_year === data.latest_year);

  return (
    <div className="space-y-6">
      {selected ? (
        <>
          <PanelSection title={`Fiscal year ${selected.fiscal_year}`}>
            <div className="grid grid-cols-2 gap-2">
              <StatTile label="Regular income" value={formatPHP(selected.ari)} hint="Actual Annual Regular Income (ARI)" />
              <StatTile
                label="LDRRMF"
                value={formatPHP(selected.ldrrmf_approp)}
                hint={`${formatPct(selected.ldrrmf_share_ari_pct)} of regular income.${floorPct ? ` Rule: ${floorPct}%` : ""}`}
                status={checkDisplay(selected.check_floor).status}
                statusLabel={checkDisplay(selected.check_floor).label}
              />
              <StatTile label="Unspent LDRRMF" value={formatPHP(selected.unspent)} hint="Carried to the special trust fund" />
              <StatTile
                label="70% fund spent"
                value={formatPct(selected.fund70_utilization_pct, 0)}
                hint={
                  reportedZeroSpending(selected)
                    ? `₱0 reported to BLGF (of ${formatPHP(selected.fund70_approp)})`
                    : `${formatPHP(selected.fund70_spent)} of ${formatPHP(selected.fund70_approp)}`
                }
              />
            </div>
          </PanelSection>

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
        </>
      ) : (
        <EmptyState
          title={`No BLGF data for ${data.year}`}
          body={
            years.length
              ? `BLGF reports for this LGU cover ${years[0]}–${years[years.length - 1]}. Move the fiscal year slider to one of those years.`
              : "BLGF has no LDRRMF or income data for this LGU."
          }
        />
      )}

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
                highlightYear={data.year}
                ariaLabel="LDRRMF share of regular income by year, with peer group, region and national medians"
              />
            </div>
            <div>
              <p className="mb-1 text-xs font-medium text-text-muted">Share of the 70% fund spent</p>
              <ComparisonLineChart
                years={years}
                series={trendSeries(data, years, "fund70_utilization_pct", "median_fund70_utilization_pct")}
                format={(v) => formatPct(v, 0)}
                highlightYear={data.year}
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
