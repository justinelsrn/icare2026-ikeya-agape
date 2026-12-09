"use client";

import { useState } from "react";

import {
  ActionList,
  ADVISORY_LABEL,
  AllocationSummary,
  allocationBasisNote,
  BeneficiariesSummary,
  BENEFICIARY_SOURCES,
  FIT_TO_CARD,
  hazardList,
  optionHazardFact,
  KEY_LIMITATIONS,
  PlanChecks,
  revenueBasisText,
  adviceSources,
  RiskBasisSummary,
  TIMELINESS_NOTE,
  timelinessBasis,
  timelinessText,
} from "@/components/advice/advice-parts";
import { IMPACT_INTRO, IMPACT_TITLE } from "@/components/impact/impact-copy";
import { ImpactMonitoring } from "@/components/impact/impact-monitoring";
import { Button, InterventionCard, SourceCaption, StatTile } from "@/components/ui";
import { useAdvice, usePolicy, useRevenueProjection } from "@/lib/api/hooks";
import type { AdviseResponse } from "@/lib/api/types";
import { formatPHP } from "@/lib/format";
import { advisoryHref, draftDefaults, draftToInputs, type PlanState } from "@/lib/plan";
import { ApiErrorState, SectionSkeleton } from "./api-state";
import { PanelNotes, PanelSection } from "./panel-section";
import { PlanForm } from "./plan-form";

const INTERVENTIONS_SHOWN = 4;

function InterventionList({ advice }: { advice: AdviseResponse }) {
  const [showAll, setShowAll] = useState(false);
  const options = advice.interventions;
  if (!options.length) return <p className="text-sm text-text-muted">No DPWH cost data for the selected hazards.</p>;
  const shown = showAll ? options : options.slice(0, INTERVENTIONS_SHOWN);
  return (
    <div className="space-y-2">
      {shown.map((o) => (
        <InterventionCard
          key={o.intervention_type}
          type={o.intervention_type}
          hazard={hazardList(o.hazards)}
          costP25={o.cost_p25}
          costMedian={o.cost_median}
          costP75={o.cost_p75}
          projects={o.n_projects}
          peerProjects={o.peer_projects_last_5y}
          hazardFact={optionHazardFact(o.hazard_fact, advice.risk_basis)}
          fit={FIT_TO_CARD[o.fit]}
          timing={o.timeliness ? timelinessText(o.timeliness) : null}
          timingBasis={o.timeliness ? timelinessBasis(o.timeliness) : null}
        />
      ))}
      {options.length > INTERVENTIONS_SHOWN ? (
        <Button variant="ghost" size="sm" onClick={() => setShowAll(!showAll)}>
          {showAll ? "Show fewer" : `Show all ${options.length} options`}
        </Button>
      ) : null}
    </div>
  );
}

function PlanResults({ advice }: { advice: AdviseResponse }) {
  return (
    <div className="space-y-6">
      <PanelSection title={`Plan for FY ${advice.fiscal_year}`} description={revenueBasisText(advice)}>
        <div className="grid grid-cols-2 gap-2">
          <StatTile label="Est. revenue" value={formatPHP(advice.est_regular_revenue)} hint={advice.revenue_is_projection ? "Projection" : "Your estimate"} />
          <StatTile label="5% floor" value={formatPHP(advice.floor_amount)} hint="RA 10121, Sec. 21" />
          <StatTile label="Proposed" value={formatPHP(advice.proposed_total)} hint="Proposed LDRRMF" />
          <StatTile label="Recommended" value={formatPHP(advice.recommended_total)} hint="Proposed or floor, whichever is higher" />
        </div>
      </PanelSection>

      <PanelSection title="Plan checks">
        <PlanChecks checks={advice.checks} />
      </PanelSection>

      <PanelSection title="Risk basis" description="Hazard and vulnerability classes (1-5, 5 = most concern) that set the hazards and the split.">
        <RiskBasisSummary basis={advice.risk_basis} />
      </PanelSection>

      <PanelSection title="Recommended split" description={allocationBasisNote(advice)}>
        <AllocationSummary advice={advice} />
      </PanelSection>

      <PanelSection title={IMPACT_TITLE} description={IMPACT_INTRO}>
        <ImpactMonitoring psgc={advice.psgc} layout="panel" />
      </PanelSection>

      <PanelSection
        title="Intervention options"
        description={`Cost per project from DPWH contracts (P25 to P75), compared with the prevention and mitigation share. Amounts in ${advice.cost_price_basis}.`}
      >
        <InterventionList advice={advice} />
        {advice.interventions.some((o) => o.timeliness) ? <p className="mt-2 text-2xs text-text-faint">{TIMELINESS_NOTE}</p> : null}
      </PanelSection>

      <PanelSection title="Potential beneficiaries" description={advice.beneficiaries.caveat}>
        <BeneficiariesSummary beneficiaries={advice.beneficiaries} />
        <div className="mt-2">
          <SourceCaption sources={BENEFICIARY_SOURCES} />
        </div>
      </PanelSection>

      <PanelSection
        title="Non-structural options"
        description="Priorities follow this LGU's hazard and vulnerability classes. Eligible uses with no open cost data, so no peso amounts."
      >
        <ul className="space-y-2">
          {advice.non_structural.map((item) => (
            <li key={item.item} className="text-sm text-text">
              {item.priority ? (
                <span className="mr-1.5 rounded-full border border-near px-1.5 py-0.5 text-2xs font-semibold text-near">Priority</span>
              ) : null}
              {item.item} <span className="text-2xs text-text-faint">· {item.thematic_area} · {item.citation.code}</span>
              {item.reason ? <span className="block text-2xs text-text-muted">{item.reason}</span> : null}
            </li>
          ))}
        </ul>
      </PanelSection>

      <PanelSection title="Next steps">
        <ActionList actions={advice.actions} />
      </PanelSection>

      <PanelNotes notes={[...advice.notes, ...KEY_LIMITATIONS]} />
      <SourceCaption sources={adviceSources(advice)} />
    </div>
  );
}

/**
 * LEARN: a draft LDRRMF checked by POST /advise. Results show the defaults first and change only when
 * "Check plan" is pressed; "Open advisory" opens the printable report for the inputs in the form.
 * The form state lives in the LGU panel (`plan`), so it survives switching tabs.
 */
export function LearnTab({ psgc, plan, onPlanChange }: { psgc: string; plan: PlanState; onPlanChange: (plan: PlanState) => void }) {
  const { draft, checked } = plan;
  const { inputs, errors } = draftToInputs(draft);

  const advice = useAdvice(psgc, checked);
  const projection = useRevenueProjection(psgc, errors.fiscalYear ? null : Number(draft.fiscalYear));
  const defaults = draftDefaults(draft, projection.data ?? null, usePolicy().data);

  return (
    <div className="space-y-6">
      <p className="text-xs text-text-muted">{ADVISORY_LABEL}</p>
      <PlanForm
        draft={draft}
        defaults={defaults}
        errors={errors}
        pending={advice.isValidating}
        advisoryHref={inputs ? advisoryHref(psgc, inputs) : null}
        suggestedHazards={advice.data?.risk_basis.hazards_suggested ?? null}
        onChange={(next) => onPlanChange({ draft: next, checked })}
        onSubmit={() => inputs && onPlanChange({ draft, checked: inputs })}
      />
      <div aria-live="polite">
        {advice.error ? (
          <ApiErrorState error={advice.error} title="Could not check this plan" />
        ) : advice.data ? (
          <PlanResults advice={advice.data} />
        ) : (
          <SectionSkeleton lines={4} />
        )}
      </div>
    </div>
  );
}
