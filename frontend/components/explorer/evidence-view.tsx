"use client";

import { useState } from "react";

import {
  EVIDENCE_DISCLAIMER,
  EvidenceDialog,
  effectParts,
  SAKUNA_SOURCE,
  sortEvidence,
} from "@/components/advice/evidence";
import { EmptyState, EvidenceChip, SourceCaption, YearBarChart } from "@/components/ui";
import { useEvidence, useLguImpacts } from "@/lib/api/hooks";
import type { EvidenceItem, LguImpactsResponse } from "@/lib/api/types";
import { formatCount, MISSING } from "@/lib/format";
import { ApiErrorState, SectionSkeleton } from "./api-state";
import { PanelSection } from "./panel-section";
import { toSourceCaption } from "./sources";

/** Bars of affected families per year; "▲n" marks years with completed DPWH flood-control contracts. */
function OwnHistory({ impacts }: { impacts: LguImpactsResponse }) {
  const total = impacts.years.reduce((sum, y) => sum + y.affected_families, 0);
  return (
    <PanelSection title="This town's own history" description="Families affected by typhoons and floods per year (DSWD DROMIC).">
      {impacts.years.length && total > 0 ? (
        <YearBarChart
          data={impacts.years.map((y) => ({
            year: y.year,
            value: y.affected_families,
            note: y.projects_completed ? `▲${y.projects_completed}` : undefined,
          }))}
          format={formatCount}
          ariaLabel="Families affected per year, with DPWH flood-control completions"
        />
      ) : (
        <EmptyState title="No affected families on record" body="DSWD reports list no affected families for this town in 2017–2025." />
      )}
      <p className="mt-1 text-2xs text-text-faint">▲n = DPWH flood-control contracts completed in this town that year.</p>
      <p className="mt-1 text-xs text-text-muted">{impacts.note}</p>
      <SourceCaption sources={impacts.sources.map(toSourceCaption)} />
    </PanelSection>
  );
}

/** Effect on one line and its CI below it; neither wraps, so the column stays narrow on small screens. */
function EffectCell({ item }: { item: EvidenceItem }) {
  const parts = effectParts(item);
  if (!parts) return <span className="text-text-muted">{MISSING}</span>;
  return (
    <>
      <span className="block whitespace-nowrap text-text">{parts.effect}</span>
      {parts.ci ? <span className="block whitespace-nowrap text-2xs text-text-faint">{parts.ci}</span> : null}
    </>
  );
}

function EvidenceTable({ items, onOpen }: { items: EvidenceItem[]; onOpen: (item: EvidenceItem) => void }) {
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">Average effect on affected families by project type</caption>
      <thead>
        <tr className="border-b border-border text-left text-2xs uppercase tracking-wide text-text-faint">
          <th className="py-2 pr-2 font-medium">Project type</th>
          <th className="py-2 pr-2 font-medium">Evidence</th>
          <th className="py-2 pr-2 text-right font-medium">Effect (95% CI)</th>
          <th className="py-2 text-right font-medium">Towns</th>
        </tr>
      </thead>
      <tbody>
        {sortEvidence(items).map((item) => (
          <tr key={item.intervention_type} className="border-b border-border/60 align-top last:border-b-0">
            <td className="py-2 pr-2 text-text">{item.intervention_type}</td>
            <td className="py-2 pr-2">
              <EvidenceChip verdict={item.verdict} onClick={() => onOpen(item)} />
            </td>
            <td className="num py-2 pr-2 text-right">
              <EffectCell item={item} />
            </td>
            <td className="num py-2 text-right text-text-muted">{item.n_treated_towns.toLocaleString()}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** EVALUATE > Evidence: the town's own descriptive history, then the average effect of each project type. */
export function EvidenceView({ psgc }: { psgc: string }) {
  const impacts = useLguImpacts(psgc);
  const evidence = useEvidence();
  const [open, setOpen] = useState<EvidenceItem | null>(null);

  return (
    <div className="space-y-6">
      {impacts.error ? (
        <ApiErrorState error={impacts.error} />
      ) : impacts.data ? (
        <OwnHistory impacts={impacts.data} />
      ) : (
        <SectionSkeleton lines={3} />
      )}

      <PanelSection
        title="Evidence by project type"
        description="Did affected families fall after towns completed their first DPWH project of each type? Average across towns, not this town's projects."
      >
        {evidence.error ? (
          <ApiErrorState error={evidence.error} />
        ) : evidence.data ? (
          <>
            <EvidenceTable items={evidence.data} onOpen={setOpen} />
            <p className="mt-2 text-2xs text-text-faint">{EVIDENCE_DISCLAIMER} Select a label for the method and limits.</p>
            <SourceCaption sources={[SAKUNA_SOURCE, { label: "BetterGov DPWH contracts (ICARE 2026 starter data)" }]} />
          </>
        ) : (
          <SectionSkeleton lines={4} />
        )}
      </PanelSection>
      <EvidenceDialog item={open} onClose={() => setOpen(null)} />
    </div>
  );
}
