"use client";

import { useState, type ReactNode } from "react";

import { DetailSheet, IconButton, LguHeader, ScoreBadge, Skeleton, Tabs } from "@/components/ui";
import { useLgu } from "@/lib/api/hooks";
import type { LguHeader as LguHeaderData } from "@/lib/api/types";
import { formatInteger, formatSigned } from "@/lib/format";
import { EMPTY_PLAN_STATE, type PlanState } from "@/lib/plan";
import { ApiErrorState } from "./api-state";
import { EvaluateTab } from "./evaluate-tab";
import { ImproveTab } from "./improve-tab";
import { MonitorTab } from "./monitor-tab";

type PanelTab = "monitor" | "evaluate" | "improve";

const TABS: Array<{ value: PanelTab; label: string }> = [
  { value: "monitor", label: "Monitor" },
  { value: "evaluate", label: "Evaluate" },
  { value: "improve", label: "Improve" },
];

function metaLine(lgu: LguHeaderData): string {
  return [
    lgu.province,
    lgu.lgu_type,
    lgu.income_class_2020 ? `${lgu.income_class_2020} income class` : null,
    lgu.population_2020 ? `pop. ${formatInteger(lgu.population_2020)} (2020)` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

function scoreBadges(lgu: LguHeaderData) {
  return [
    { label: "Risk", value: lgu.classes.risk },
    { label: "Hazard", value: lgu.classes.hazard },
    { label: "Exposure", value: lgu.classes.exposure },
    { label: "Vulnerability", value: lgu.classes.vulnerability },
  ];
}

/** Peer group and gap score: the gap is a comparison, so it is labelled exploratory wherever it appears. */
function PeerLine({ lgu }: { lgu: LguHeaderData }) {
  return (
    <p className="mt-3 text-xs text-text-muted">
      {lgu.peer_group ? <>Peer group: {lgu.peer_group}</> : null}
      {lgu.gap_score != null ? (
        <>
          {lgu.peer_group ? " · " : null}
          Gap score <span className="num font-semibold text-text">{formatSigned(lgu.gap_score)}</span>{" "}
          <span className="text-text-faint">(exploratory indicator)</span>
        </>
      ) : null}
    </p>
  );
}

/** Tabs + scrollable body, shared by the docked panel and the mobile sheet. Holds the Improve form so it survives tab switches. */
function PanelBody({ psgc, year, children }: { psgc: string; year: number | null; children?: ReactNode }) {
  const [tab, setTab] = useState<PanelTab>("monitor");
  const [plan, setPlan] = useState<PlanState>(EMPTY_PLAN_STATE);
  return (
    <>
      {children}
      <div className="border-b border-border px-5 py-3">
        <Tabs items={TABS} value={tab} onChange={setTab} ariaLabel="LGU panel sections" />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        {tab === "monitor" && <MonitorTab psgc={psgc} year={year} />}
        {tab === "evaluate" && <EvaluateTab psgc={psgc} />}
        {tab === "improve" && <ImproveTab psgc={psgc} plan={plan} onPlanChange={setPlan} />}
      </div>
    </>
  );
}

function HeaderSkeleton({ onClose }: { onClose: () => void }) {
  return (
    <header className="flex items-start justify-between gap-3 border-b border-border p-5">
      <div className="flex-1 space-y-2">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-3 w-64" />
        <Skeleton className="h-6 w-full" />
      </div>
      <IconButton icon="close" label="Close panel" onClick={onClose} className="shadow-none" />
    </header>
  );
}

/** Desktop: glass panel docked on the right of the map. */
/** `year` is the map's fiscal year (null for metrics without years); the Monitor tab follows it. */
export function LguPanel({ psgc, year, onClose }: { psgc: string; year: number | null; onClose: () => void }) {
  const { data: lgu, error } = useLgu(psgc);
  return (
    <div className="glass flex h-full flex-col overflow-hidden rounded-[var(--radius-xl)]" aria-label="LGU details" role="region">
      {error ? (
        <div className="p-5">
          <div className="mb-3 flex justify-end">
            <IconButton icon="close" label="Close panel" onClick={onClose} className="shadow-none" />
          </div>
          <ApiErrorState error={error} title="Could not load this LGU" />
        </div>
      ) : (
        // Keyed by PSGC so tab state resets cleanly when another LGU is picked.
        <PanelBody key={psgc} psgc={psgc} year={year}>
          {lgu ? (
            <LguHeader name={lgu.name.trim()} meta={metaLine(lgu)} scores={scoreBadges(lgu)} onClose={onClose}>
              <PeerLine lgu={lgu} />
            </LguHeader>
          ) : (
            <HeaderSkeleton onClose={onClose} />
          )}
        </PanelBody>
      )}
    </div>
  );
}

/** Narrow screens: the same content in a sheet. */
export function LguSheet({ psgc, year, onClose }: { psgc: string; year: number | null; onClose: () => void }) {
  const { data: lgu, error } = useLgu(psgc);
  return (
    <DetailSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={lgu?.name.trim() ?? "Loading…"}
      description={lgu ? metaLine(lgu) : undefined}
    >
      {error ? (
        <ApiErrorState error={error} title="Could not load this LGU" />
      ) : (
        <div className="-m-5 flex min-h-full flex-col">
          <PanelBody key={psgc} psgc={psgc} year={year}>
            {lgu ? (
              <div className="px-5 pt-4">
                <div className="flex flex-wrap gap-1.5">
                  {scoreBadges(lgu).map((s) => (
                    <ScoreBadge key={s.label} label={s.label} value={s.value} />
                  ))}
                </div>
                <PeerLine lgu={lgu} />
              </div>
            ) : null}
          </PanelBody>
        </div>
      )}
    </DetailSheet>
  );
}
