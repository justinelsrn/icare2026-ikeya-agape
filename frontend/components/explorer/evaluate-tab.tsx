"use client";

import Link from "next/link";
import { useState } from "react";

import { ImpactMonitoring } from "@/components/impact/impact-monitoring";
import {
  buttonClasses,
  EmptyState,
  Icon,
  IndicatorTable,
  ScoreBadge,
  SourceCaption,
  Tabs,
  YearBarChart,
  type IndicatorRow,
} from "@/components/ui";
import { IMPACT_TITLE } from "@/components/impact/impact-copy";
import { useEvaluate } from "@/lib/api/hooks";
import type { EvaluateResponse, ScoreItem } from "@/lib/api/types";
import { formatPHP, formatRegionalClass, formatWithUnit, MISSING } from "@/lib/format";
import { ApiErrorState, SectionSkeleton } from "./api-state";
import { PanelNotes, PanelSection } from "./panel-section";
import { toSourceCaption } from "./sources";

type EvaluateView = "hazard" | "exposure" | "vulnerability" | "projects";

const VIEWS: Array<{ value: EvaluateView; label: string }> = [
  { value: "hazard", label: "Hazard" },
  { value: "exposure", label: "Exposure" },
  { value: "vulnerability", label: "Vulnerability" },
  { value: "projects", label: "Projects" },
];

const PILOT_ONLY = {
  title: "Assessed for the Metro Manila pilot only",
  body: "Hazard and exposure use UPRI Project NOAH maps, which this pilot covers for NCR. Vulnerability covers every LGU.",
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
        <ScoreBadge
          label="Vulnerability"
          value={data.vulnerability_class}
          text={formatRegionalClass(data.vulnerability_class, data.vulnerability_class_within_region)}
        />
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

/** Metro Manila only: where the works are on the flood map, and the way to the interactive map. */
function FloodMapSection({ psgc }: { psgc: string }) {
  return (
    <PanelSection title={IMPACT_TITLE} description="Completed DPWH works against the modeled 100-year flood.">
      <Link href={`/lgu/${psgc}/map`} className={`${buttonClasses({ variant: "primary", size: "sm" })} mb-3`}>
        <Icon name="map" />
        View map
      </Link>
      <ImpactMonitoring psgc={psgc} layout="panel" withList />
    </PanelSection>
  );
}

function ProjectsSection({ data }: { data: EvaluateResponse }) {
  const projects = data.projects_by_year;
  return (
    <PanelSection title="Completed flood-control projects" description="DPWH projects in this LGU by completion year: contract cost in nominal pesos (as contracted), with project count.">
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
  );
}

/** EVALUATE: hazard, exposure, vulnerability, and this LGU's completed DPWH flood-control projects. */
export function EvaluateTab({ psgc, openProjects }: { psgc: string; openProjects: boolean }) {
  const [chosenView, setView] = useState<EvaluateView | null>(openProjects ? "projects" : null);
  const { data, error, isLoading } = useEvaluate(psgc);
  // Until a sub-tab is picked, open where there is data: Hazard for the NCR pilot, Vulnerability elsewhere.
  const view = chosenView ?? (data && !data.risk_assessed ? "vulnerability" : "hazard");

  return (
    <div className="space-y-5">
      <Tabs items={VIEWS} value={view} onChange={setView} size="sm" ariaLabel="Evaluate sections" />
      {error ? (
        <ApiErrorState error={error} />
      ) : isLoading || !data ? (
        <SectionSkeleton lines={5} />
      ) : (
        <>
          {view === "hazard" && <HazardView data={data} />}
          {view === "exposure" && <ExposureView data={data} />}
          {view === "vulnerability" && <VulnerabilityView data={data} />}
          {view === "projects" && (
            <>
              {data.risk_assessed ? <FloodMapSection psgc={psgc} /> : null}
              <ProjectsSection data={data} />
            </>
          )}
          {view !== "projects" && <PanelNotes notes={data.notes} />}
          <SourceCaption sources={data.sources.map(toSourceCaption)} />
        </>
      )}
    </div>
  );
}
