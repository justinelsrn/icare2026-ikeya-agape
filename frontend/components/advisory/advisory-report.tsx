"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import {
  ActionList,
  adviceSources,
  ADVISORY_LABEL,
  AllocationSummary,
  allocationTemplateNote,
  FIT_SHORT_LABEL,
  hazardList,
  INCOME_BASE_CAVEAT,
  KEY_LIMITATIONS,
  PlanChecks,
  revenueBasisText,
} from "@/components/advice/advice-parts";
import { evidenceByType, evidenceSummary, SAKUNA_SOURCE } from "@/components/advice/evidence";
import { ApiErrorState, SectionSkeleton } from "@/components/explorer/api-state";
import { Button, buttonClasses, Icon, SourceCaption } from "@/components/ui";
import { useAdvice, useEvidence, useLgu } from "@/lib/api/hooks";
import type { AdviseResponse, EvidenceItem, FitLabel, LguHeader } from "@/lib/api/types";
import { compactPHP } from "@/lib/design/tokens";
import { formatPHPFull } from "@/lib/format";
import { hazardLabel, type PlanInputs } from "@/lib/plan";
import { cn } from "@/lib/utils";

const FIT_CLASS: Record<FitLabel, string> = {
  fits_ldrrmf: "text-pass",
  needs_co_financing: "text-near",
  national_scale: "text-info",
};

function ReportSection({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("break-inside-avoid", className)}>
      <h2 className="border-b border-border-strong pb-0.5 text-xs font-semibold uppercase tracking-wider text-text-muted">{title}</h2>
      <div className="mt-1.5">{children}</div>
    </section>
  );
}

function Toolbar({ psgc }: { psgc: string }) {
  return (
    <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-2">
      <Link href={`/?lgu=${psgc}`} className={buttonClasses({ variant: "ghost", size: "sm" })}>
        <Icon name="map" />
        Back to map
      </Link>
      <Button variant="primary" size="sm" onClick={() => window.print()}>
        <Icon name="print" />
        Print / Save as PDF
      </Button>
    </div>
  );
}

function ReportHeader({ advice, lgu, generatedOn }: { advice: AdviseResponse; lgu: LguHeader | undefined; generatedOn: string }) {
  return (
    <header className="border-b-2 border-text pb-2">
      <p className="text-2xs font-semibold uppercase tracking-wider text-text-muted"><span className="normal-case">AGAPe</span> · LDRRMF plan advisory · FY {advice.fiscal_year}</p>
      <div className="mt-0.5 flex flex-wrap items-baseline justify-between gap-x-6">
        <h1 className="text-xl font-semibold tracking-tight">{advice.name.trim()}</h1>
        <p className="text-xs text-text-muted">
          {lgu ? `${lgu.province} · ` : null}PSGC <span className="num">{advice.psgc}</span> · Generated {generatedOn}
        </p>
      </div>
      <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-info">
        <Icon name="scale" size={14} />
        {ADVISORY_LABEL}
      </p>
    </header>
  );
}

function Figure({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div>
      <dt className="text-2xs text-text-faint">{label}</dt>
      <dd className="num text-sm font-semibold">{value}</dd>
      {note ? <dd className="text-2xs text-text-faint">{note}</dd> : null}
    </div>
  );
}

function BudgetFigures({ advice }: { advice: AdviseResponse }) {
  const raise = advice.recommended_total - advice.proposed_total;
  return (
    <ReportSection title="Revenue basis and total">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5">
        <Figure label="Estimated regular revenue" value={formatPHPFull(advice.est_regular_revenue)} note={revenueBasisText(advice)} />
        <Figure label="5% floor" value={formatPHPFull(advice.floor_amount)} note="RA 10121, Sec. 21" />
        <Figure label="Proposed LDRRMF" value={formatPHPFull(advice.proposed_total)} />
        <Figure
          label="Recommended LDRRMF"
          value={formatPHPFull(advice.recommended_total)}
          note={raise > 0 ? `Raised to the floor (+${formatPHPFull(raise)})` : "Proposal meets the floor"}
        />
      </dl>
      {advice.revenue_is_projection ? <p className="mt-1.5 text-2xs leading-snug text-text-faint">{INCOME_BASE_CAVEAT}</p> : null}
    </ReportSection>
  );
}

function InterventionTable({ advice, evidence }: { advice: AdviseResponse; evidence: Map<string, EvidenceItem> }) {
  if (!advice.interventions.length) return <p className="text-xs text-text-muted">No DPWH cost data for the selected hazards.</p>;
  return (
    <table className="w-full text-xs">
      <caption className="sr-only">Intervention options with DPWH contract costs</caption>
      <thead>
        <tr className="border-b border-border text-left text-2xs uppercase tracking-wide text-text-faint">
          <th className="py-1 pr-2 font-medium">Intervention</th>
          <th className="py-1 pr-2 text-right font-medium">Median</th>
          <th className="py-1 pr-2 text-right font-medium">P25–P75</th>
          <th className="py-1 pr-2 font-medium">Fit</th>
          <th className="py-1 text-right font-medium" title="Completed in peer LGUs in the last 5 years">
            Peers 5y
          </th>
        </tr>
      </thead>
      <tbody>
        {advice.interventions.map((o) => (
          <tr key={o.intervention_type} className="border-b border-border/60 align-top last:border-b-0">
            <td className="py-1 pr-2">
              {o.intervention_type}
              <span className="block text-2xs text-text-faint">
                {hazardList(o.hazards)}
                {evidence.has(o.intervention_type) ? ` · Evidence: ${evidenceSummary(evidence.get(o.intervention_type)!)}` : null}
              </span>
            </td>
            <td className="num py-1 pr-2 text-right">{compactPHP(o.cost_median)}</td>
            <td className="num whitespace-nowrap py-1 pr-2 text-right text-text-muted">
              {compactPHP(o.cost_p25)}–{compactPHP(o.cost_p75)}
            </td>
            <td className={cn("py-1 pr-2 font-semibold", FIT_CLASS[o.fit])}>{FIT_SHORT_LABEL[o.fit]}</td>
            <td className="num py-1 text-right">{o.peer_projects_last_5y}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Signatures() {
  return (
    <div className="grid break-inside-avoid grid-cols-2 gap-8 pt-6 text-xs">
      {[
        ["Prepared by", "LDRRMO"],
        ["Reviewed by", "Budget Officer"],
      ].map(([role, office]) => (
        <div key={role}>
          <div className="h-6 border-b border-text" />
          <p className="mt-1 text-text-muted">
            {role} ({office})
          </p>
        </div>
      ))}
    </div>
  );
}

function Report({ advice, lgu, inputs, generatedOn }: { advice: AdviseResponse; lgu: LguHeader | undefined; inputs: PlanInputs; generatedOn: string }) {
  const notes = [...new Set([...advice.notes, ...KEY_LIMITATIONS])];
  const evidence = evidenceByType(useEvidence().data);
  return (
    <article className="advisory space-y-3">
      <ReportHeader advice={advice} lgu={lgu} generatedOn={generatedOn} />

      <div className="advisory-columns grid gap-x-6 gap-y-3 md:grid-cols-2">
        <div className="space-y-3">
          <BudgetFigures advice={advice} />
          <ReportSection title="Plan checks">
            <PlanChecks checks={advice.checks} />
          </ReportSection>
          <ReportSection title="Recommended split">
            <AllocationSummary advice={advice} format={formatPHPFull} />
            <p className="mt-1 text-2xs text-text-faint">{allocationTemplateNote(advice.allocation_template)}</p>
          </ReportSection>
        </div>

        <div className="space-y-3">
          <ReportSection title={`Intervention options · ${inputs.hazards.map(hazardLabel).join(", ")}`}>
            <InterventionTable advice={advice} evidence={evidence} />
            <p className="mt-1 text-2xs text-text-faint">
              Cost per project from DPWH contracts, in {advice.cost_price_basis}. Fit compares the P25 cost with the prevention and mitigation share.
              {evidence.size
                ? " Evidence: average change in families affected by typhoons and floods after towns completed a project of the type, vs same-province towns without one yet (DSWD DROMIC via sakuna, CC BY 4.0). Exploratory, not an audit."
                : null}
            </p>
          </ReportSection>
          <ReportSection title="Non-structural options (no open cost data)">
            <ul className="space-y-0.5 text-xs">
              {advice.non_structural.map((item) => (
                <li key={item.item}>
                  {item.item} <span className="text-2xs text-text-faint">· {item.thematic_area}</span>
                </li>
              ))}
            </ul>
            <p className="mt-1 text-2xs text-text-faint">Basis: {advice.non_structural[0]?.citation.code}</p>
          </ReportSection>
        </div>
      </div>

      <ReportSection title="Recommended actions">
        <ActionList actions={advice.actions} />
      </ReportSection>

      <ReportSection title="Notes, sources and limitations">
        <ul className="list-disc space-y-0.5 pl-4 text-2xs leading-snug text-text-muted">
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
        <SourceCaption sources={evidence.size ? [...adviceSources(advice), SAKUNA_SOURCE] : adviceSources(advice)} />
      </ReportSection>

      <Signatures />
    </article>
  );
}

/** Printable advisory for one LGU and one plan (inputs from the URL). */
export function AdvisoryReport({ psgc, inputs, generatedOn }: { psgc: string; inputs: PlanInputs; generatedOn: string }) {
  const advice = useAdvice(psgc, inputs);
  const lgu = useLgu(psgc);
  return (
    <main className="mx-auto max-w-[60rem] px-6 py-8 print:max-w-none print:p-0">
      <Toolbar psgc={psgc} />
      {advice.error ? (
        <ApiErrorState error={advice.error} title="Could not prepare this advisory" />
      ) : advice.data ? (
        <Report advice={advice.data} lgu={lgu.data} inputs={inputs} generatedOn={generatedOn} />
      ) : (
        <SectionSkeleton lines={6} />
      )}
    </main>
  );
}
