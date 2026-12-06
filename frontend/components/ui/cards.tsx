import { compactPHP } from "@/lib/design/tokens";
import { EventStudyMini } from "./charts";
import { Icon, SourceCaption, cn } from "./primitives";

export type Fit = "fits" | "cofinance" | "national";
export type Verdict = "reduction" | "no-change" | "insufficient";

const FIT: Record<Fit, { label: string; className: string }> = {
  fits: { label: "Fits the LDRRMF", className: "border-pass text-pass" },
  cofinance: { label: "Needs co-financing", className: "border-near text-near" },
  national: { label: "National-scale: coordinate with DPWH", className: "border-info text-info" },
};

const VERDICT: Record<Verdict, { label: string; className: string }> = {
  reduction: { label: "Reduction found", className: "bg-[color-mix(in_srgb,var(--status-pass)_18%,transparent)] text-pass" },
  "no-change": { label: "No clear change", className: "bg-surface-3 text-text-muted" },
  insufficient: { label: "Not enough data", className: "border border-dashed border-border-strong bg-surface-1 text-text-faint" },
};

export function evidenceLabel(verdict: Verdict): string {
  return VERDICT[verdict].label;
}

/** Verdict pill; a button that opens the evidence when `onClick` is given, plain text otherwise. */
export function EvidenceChip({ verdict, onClick }: { verdict: Verdict; onClick?: () => void }) {
  const className = cn("shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-2xs font-semibold", VERDICT[verdict].className);
  if (!onClick) return <span className={className}>{VERDICT[verdict].label}</span>;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(className, "hover:underline")}
      aria-label={`Evidence: ${VERDICT[verdict].label}. Show details`}
    >
      {VERDICT[verdict].label}
    </button>
  );
}

/* ---------- Intervention card ---------- */
export function InterventionCard({
  type,
  hazard,
  costP25,
  costMedian,
  costP75,
  projects,
  fit,
  peerProjects,
  verdict,
  onEvidence,
  hazardFact,
}: {
  type: string;
  hazard: string;
  /** Why it is listed for this LGU, e.g. "22% of land is in medium or high landslide zones". */
  hazardFact?: string | null;
  costP25: number;
  costMedian: number;
  costP75: number;
  projects: number;
  fit: Fit;
  /** Projects of this type completed in peer LGUs in the last 5 years. */
  peerProjects?: number;
  /** Evidence chip; omitted where no estimate is available. */
  verdict?: Verdict;
  onEvidence?: () => void;
}) {
  return (
    <article className="rounded-[var(--radius-md)] border border-border bg-surface-2 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-text">{type}</h4>
          <p className="text-2xs text-text-faint">For {hazard}</p>
          {hazardFact ? <p className="text-2xs text-text-muted">Here: {hazardFact}</p> : null}
        </div>
        <span className={cn("rounded-full border px-2 py-0.5 text-2xs font-semibold", FIT[fit].className)}>{FIT[fit].label}</span>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
        {[
          ["Low (P25)", costP25],
          ["Typical", costMedian],
          ["High (P75)", costP75],
        ].map(([l, v]) => (
          <div key={l as string} className="rounded-[var(--radius-sm)] bg-surface-1 py-2">
            <dt className="text-2xs text-text-faint">{l}</dt>
            <dd className="num text-sm text-text">{compactPHP(v as number)}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-2xs text-text-faint">
          Based on <span className="num">{projects.toLocaleString()}</span> DPWH contracts awarded 2018–2025
          {peerProjects != null ? (
            <>
              {" · "}
              <span className="num">{peerProjects.toLocaleString()}</span> in peer LGUs, last 5 years
            </>
          ) : null}
        </p>
        {verdict ? <EvidenceChip verdict={verdict} onClick={onEvidence} /> : null}
      </div>
    </article>
  );
}

/* ---------- Evidence card ---------- */
const DEFAULT_EVIDENCE_SOURCES = [
  { label: "DSWD DROMIC via sakuna", license: "CC BY 4.0", href: "https://github.com/OrcaDS/sakuna" },
  { label: "BetterGov DPWH contracts" },
];

function signedPct(value: number): string {
  return `${value > 0 ? "+" : ""}${value.toFixed(0)}%`;
}

/** Average effect of one project type (never one project or LGU), with its uncertainty, checks and limits. */
export function EvidenceCard({
  type,
  verdict,
  verdictReason,
  effectPct,
  ciLow,
  ciHigh,
  towns,
  controlTowns,
  preTrendOk,
  preTrendP,
  points,
  method,
  outcome,
  window,
  limits,
  sources = DEFAULT_EVIDENCE_SOURCES,
}: {
  type: string;
  verdict?: Verdict;
  /** Why the verdict is "not enough data", if it is. */
  verdictReason?: string | null;
  effectPct: number | null;
  ciLow: number | null;
  ciHigh: number | null;
  /** Towns with a first completed project in the study window. */
  towns: number;
  controlTowns?: number;
  preTrendOk: boolean;
  preTrendP?: number | null;
  points: Array<{ t: number; est: number; lo: number; hi: number }>;
  method?: string;
  outcome?: string;
  window?: string;
  limits: string[];
  sources?: Array<{ label: string; license?: string; href?: string }>;
}) {
  return (
    <article className="rounded-[var(--radius-md)] border border-border bg-surface-2 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h4 className="text-sm font-semibold text-text">Before and after: {type}</h4>
        {verdict ? <EvidenceChip verdict={verdict} /> : null}
      </div>
      <p className="mt-2 text-sm text-text">
        {effectPct == null ? (
          "Not enough comparable towns to estimate an effect."
        ) : (
          <>
            On average, towns that completed their first project of this type saw affected families change by{" "}
            <span className="num font-semibold">{signedPct(effectPct)}</span>{" "}
            {ciLow != null && ciHigh != null ? (
              <span className="num text-text-muted">
                (95% CI {signedPct(ciLow)} to {signedPct(ciHigh)})
              </span>
            ) : null}
            , compared with similar towns in the same province that had not yet completed one.
          </>
        )}
      </p>
      {verdictReason ? <p className="mt-1 text-xs text-near">{verdictReason}</p> : null}
      <p className="mt-1 text-2xs text-text-faint">
        <span className="num">{towns.toLocaleString()}</span> towns with a completed project
        {controlTowns != null ? (
          <>
            {" "}
            vs <span className="num">{controlTowns.toLocaleString()}</span> comparison towns
          </>
        ) : null}{" "}
        · {preTrendOk ? "No clear difference before completion" : "Towns already differed before completion: read with caution"}
        {preTrendP != null ? <span className="num"> (pre-trend p = {preTrendP.toFixed(2)})</span> : null}
      </p>
      {points.length ? (
        <div className="mt-3 max-w-sm">
          <EventStudyMini points={points} />
          <p className="text-2xs text-text-faint">Change vs the year before completion (−1), with 95% intervals.</p>
        </div>
      ) : null}
      {method || outcome || window ? (
        <dl className="mt-3 space-y-1 text-xs text-text-muted">
          {outcome ? (
            <div>
              <dt className="inline font-semibold text-text">Outcome: </dt>
              <dd className="inline">{outcome}</dd>
            </div>
          ) : null}
          {window ? (
            <div>
              <dt className="inline font-semibold text-text">Window: </dt>
              <dd className="inline">{window}</dd>
            </div>
          ) : null}
          {method ? (
            <div>
              <dt className="inline font-semibold text-text">Method: </dt>
              <dd className="inline">{method}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-text-muted hover:text-text">
          <Icon name="info" className="mr-1 inline h-3.5 w-3.5" />
          Limits of this estimate
        </summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-text-muted">
          {limits.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </details>
      <p className="mt-3 text-2xs text-text-faint">
        Average for the project type, from public data. Exploratory, not an audit of any project, LGU or contractor.
      </p>
      <SourceCaption sources={sources} />
    </article>
  );
}
