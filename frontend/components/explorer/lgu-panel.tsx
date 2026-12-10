"use client";

import { useState, type ReactNode } from "react";

import { DetailSheet, IconButton, LguHeader, ScoreBadge, Skeleton, Tabs } from "@/components/ui";
import { useLgu } from "@/lib/api/hooks";
import type { LguHeader as LguHeaderData } from "@/lib/api/types";
import { formatInteger, formatRegionalClass } from "@/lib/format";
import { EMPTY_PLAN_STATE, type PlanState } from "@/lib/plan";
import { ApiErrorState } from "./api-state";
import { EvaluateTab } from "./evaluate-tab";
import { LearnTab } from "./learn-tab";
import { MonitorTab } from "./monitor-tab";

type PanelTab = "monitor" | "evaluate" | "learn";

const TABS: Array<{ value: PanelTab; label: string }> = [
  { value: "monitor", label: "Monitor" },
  { value: "evaluate", label: "Evaluate" },
  { value: "learn", label: "Learn" },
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
    {
      label: "Vulnerability",
      value: lgu.classes.vulnerability,
      text: formatRegionalClass(lgu.classes.vulnerability, lgu.vulnerability_class_within_region),
    },
  ];
}

/** Peer group used for the Monitor comparisons. */
function PeerLine({ lgu }: { lgu: LguHeaderData }) {
  if (!lgu.peer_group) return null;
  return <p className="mt-3 text-xs text-text-muted">Peer group: {lgu.peer_group}</p>;
}

/** Tabs + scrollable body, shared by the docked panel and the mobile sheet. Holds the Improve form so it survives tab switches. */
function PanelBody({
  psgc,
  year,
  openProjects,
  children,
}: {
  psgc: string;
  year: number | null;
  /** Start on Evaluate > Projects instead of Monitor. */
  openProjects: boolean;
  children?: ReactNode;
}) {
  const [tab, setTab] = useState<PanelTab>(openProjects ? "evaluate" : "monitor");
  const [plan, setPlan] = useState<PlanState>(EMPTY_PLAN_STATE);
  return (
    <>
      {children}
      <div className="border-b border-border px-5 py-3">
        <Tabs items={TABS} value={tab} onChange={setTab} ariaLabel="LGU panel sections" />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        {tab === "monitor" && <MonitorTab psgc={psgc} year={year} />}
        {tab === "evaluate" && <EvaluateTab psgc={psgc} openProjects={openProjects} />}
        {tab === "learn" && <LearnTab psgc={psgc} plan={plan} onPlanChange={setPlan} />}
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

type LguPanelProps = { psgc: string; year: number | null; openProjects: boolean; onClose: () => void };

/** Desktop: glass panel docked on the right of the map. */
/** `year` is the map's fiscal year (null for metrics without years); the Monitor tab follows it. */
export function LguPanel({ psgc, year, openProjects, onClose }: LguPanelProps) {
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
        <PanelBody key={psgc} psgc={psgc} year={year} openProjects={openProjects}>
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
export function LguSheet({ psgc, year, openProjects, onClose }: LguPanelProps) {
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
          <PanelBody key={psgc} psgc={psgc} year={year} openProjects={openProjects}>
            {lgu ? (
              <div className="px-5 pt-4">
                <div className="flex flex-wrap gap-1.5">
                  {scoreBadges(lgu).map((s) => (
                    <ScoreBadge key={s.label} {...s} />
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
