"use client";

import { useState } from "react";

import {
  EmptyState,
  ExploratoryNote,
  IndicatorTable,
  ScoreBadge,
  SourceCaption,
  StatTile,
  StatusPill,
  Tabs,
  YearBarChart,
  type IndicatorRow,
} from "@/components/ui";
import { useEvaluate } from "@/lib/api/hooks";
import type { EvaluateResponse, ScoreItem } from "@/lib/api/types";
import { formatPHP, formatSigned, formatWithUnit, MISSING } from "@/lib/format";
import { ApiErrorState, SectionSkeleton } from "./api-state";
import { EvidenceView } from "./evidence-view";
import { PanelNotes, PanelSection } from "./panel-section";
import { toSourceCaption } from "./sources";

type EvaluateView = "hazard" | "exposure" | "vulnerability" | "gap" | "evidence";

const VIEWS: Array<{ value: EvaluateView; label: string }> = [
  { value: "hazard", label: "Hazard" },
  { value: "exposure", label: "Exposure" },
  { value: "vulnerability", label: "Vulnerability" },
  { value: "gap", label: "Gap" },
  { value: "evidence", label: "Evidence" },
];

const PILOT_ONLY = {
  title: "Assessed for the Metro Manila pilot only",
  body: "Hazard and exposure use UPRI Project NOAH maps, which this pilot covers for NCR. Vulnerability and the gap score cover every LGU.",
};

function rawRows(items: ScoreItem[]): IndicatorRow[] {
  return items.map((item) => ({ indicator: item.label, raw: formatWithUnit(item.value, item.unit), score: null, quintile: null }));
}

/**
 * Indicator rows with a concern score (5 = most concern) next to the national quintile of the raw value.
 * For adaptive capacity a high quintile is good, so its concern score is inverted.
 */
function scoredRows(items: ScoreItem[], highIsGood = false): IndicatorRow[] {
  return items.map((item) => {
    const quintile = item.score_1_to_5;
    return {
      indicator: item.label,
      raw: formatWithUnit(item.value, item.unit),
      score: quintile == null ? null : highIsGood ? 6 - quintile : quintile,
      quintile,
    };
  });
}

function HazardView({ data }: { data: EvaluateResponse }) {
  if (!data.risk_assessed) return <EmptyState {...PILOT_ONLY} />;
  return (
    <PanelSection title="Hazard" description="Share of land area in each hazard zone (UPRI Project NOAH).">
      <div className="mb-3 flex flex-wrap gap-1.5">
        <ScoreBadge label="Hazard" value={data.hazard_class} />
        <ScoreBadge label="Risk" value={data.risk_class} />
      </div>
      <IndicatorTable rows={rawRows(data.hazard)} caption="Hazard indicators" showScores={false} />
    </PanelSection>
  );
}

function ExposureView({ data }: { data: EvaluateResponse }) {
  if (!data.risk_assessed) return <EmptyState {...PILOT_ONLY} />;
  return (
    <PanelSection title="Exposure" description="People living in flood hazard areas (100-year return period).">
      <div className="mb-3">
        <ScoreBadge label="Exposure" value={data.exposure_class} />
      </div>
      <IndicatorTable rows={rawRows(data.exposure)} caption="Exposure indicators" showScores={false} />
    </PanelSection>
  );
}

function VulnerabilityView({ data }: { data: EvaluateResponse }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-1.5">
        <ScoreBadge label="Vulnerability" value={data.vulnerability_class} />
        <ScoreBadge label="Sensitivity" value={data.sensitivity_class} />
        <span className="rounded-full border border-border px-2.5 py-1 text-xs text-text-muted">
          Adaptive capacity <span className="num font-semibold text-text">{data.adaptive_capacity_class ?? MISSING}</span> of 5
          (higher is better)
        </span>
      </div>
      <p className="text-xs text-text-faint">
        Score: 1–5, 5 = most concern. Quintile: national rank of the value, 5 = highest.
      </p>
      <PanelSection title="Sensitivity">
        <IndicatorTable rows={scoredRows(data.sensitivity)} caption="Sensitivity indicators" />
      </PanelSection>
      <PanelSection title="Adaptive capacity">
        <IndicatorTable rows={scoredRows(data.adaptive_capacity, true)} caption="Adaptive capacity indicators" />
      </PanelSection>
    </div>
  );
}

function GapView({ data }: { data: EvaluateResponse }) {
  const projects = data.projects_by_year;
  return (
    <div className="space-y-5">
      <PanelSection
        title="Risk vs spending"
        description={data.comparison_set ? `Ranked within: ${data.comparison_set}. Need is based on ${data.need_basis ?? "available scores"}.` : undefined}
      >
        <div className="grid grid-cols-3 gap-2">
          <StatTile label="Need" value={data.need_score == null ? MISSING : data.need_score.toFixed(0)} hint="Percentile, 0–100" />
          <StatTile label="Effort" value={data.effort_score == null ? MISSING : data.effort_score.toFixed(0)} hint="Percentile, 0–100" />
          <StatTile label="Gap" value={formatSigned(data.gap_score)} hint="Need minus effort" />
        </div>
        {data.high_gap ? (
          <div className="mt-3 flex items-start gap-2 text-sm text-text-muted">
            <StatusPill status="info">For review</StatusPill>
            <span>Need ranks well ahead of disaster-fund spending among comparable LGUs.</span>
          </div>
        ) : null}
        <ExploratoryNote />
      </PanelSection>

      <PanelSection title="Completed flood-control projects" description="DPWH projects in this LGU by completion year: contract cost, with project count.">
        {projects.length ? (
          <YearBarChart
            data={projects.map((p) => ({ year: p.completion_year, value: p.total_cost, note: `${p.n_projects} project${p.n_projects === 1 ? "" : "s"}` }))}
            format={formatPHP}
            ariaLabel="Completed DPWH flood-control project cost by year"
          />
        ) : (
          <EmptyState title="No completed projects on record" body="The DPWH data has no completed flood-control projects for this LGU." />
        )}
      </PanelSection>
    </div>
  );
}

/** EVALUATE: hazard, exposure, vulnerability, the exploratory risk-vs-spending gap and impact evidence. */
export function EvaluateTab({ psgc }: { psgc: string }) {
  const [chosenView, setView] = useState<EvaluateView | null>(null);
  const { data, error, isLoading } = useEvaluate(psgc);
  // Until a sub-tab is picked, open where there is data: Hazard for the NCR pilot, Vulnerability elsewhere.
  const view = chosenView ?? (data && !data.risk_assessed ? "vulnerability" : "hazard");

  return (
    <div className="space-y-5">
      <Tabs items={VIEWS} value={view} onChange={setView} size="sm" ariaLabel="Evaluate sections" />
      {view === "evidence" ? (
        // Its own endpoints, so it does not wait for /evaluate.
        <EvidenceView psgc={psgc} />
      ) : error ? (
        <ApiErrorState error={error} />
      ) : isLoading || !data ? (
        <SectionSkeleton lines={5} />
      ) : (
        <>
          {view === "hazard" && <HazardView data={data} />}
          {view === "exposure" && <ExposureView data={data} />}
          {view === "vulnerability" && <VulnerabilityView data={data} />}
          {view === "gap" && <GapView data={data} />}
          <PanelNotes notes={data.notes} />
          <SourceCaption sources={data.sources.map(toSourceCaption)} />
        </>
      )}
    </div>
  );
}
