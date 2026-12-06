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
  reduction: { label: "Evidence: fewer affected families", className: "bg-[color-mix(in_srgb,var(--status-pass)_18%,transparent)] text-pass" },
  "no-change": { label: "Evidence: no clear change", className: "bg-surface-3 text-text-muted" },
  insufficient: { label: "Evidence: not enough data", className: "border border-dashed border-border-strong text-text-faint" },
};

export function EvidenceChip({ verdict, onClick }: { verdict: Verdict; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("rounded-full px-2.5 py-0.5 text-2xs font-semibold", VERDICT[verdict].className)}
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
}: {
  type: string;
  hazard: string;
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
          Based on <span className="num">{projects.toLocaleString()}</span> DPWH contracts, 2016–2025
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
export function EvidenceCard({
  type,
  effectPct,
  ciLow,
  ciHigh,
  towns,
  preTrendOk,
  points,
  limits,
}: {
  type: string;
  effectPct: number | null;
  ciLow: number | null;
  ciHigh: number | null;
  towns: number;
  preTrendOk: boolean;
  points: Array<{ t: number; est: number; lo: number; hi: number }>;
  limits: string[];
}) {
  return (
    <article className="rounded-[var(--radius-md)] border border-border bg-surface-2 p-4">
      <h4 className="text-sm font-semibold text-text">Before and after: {type}</h4>
      <p className="mt-2 text-sm text-text">
        {effectPct == null ? (
          "Not enough comparable towns to estimate an effect."
        ) : (
          <>
            Affected families changed by <span className="num font-semibold">{effectPct > 0 ? "+" : ""}{effectPct.toFixed(0)}%</span> after completion{" "}
            <span className="num text-text-muted">
              (95% CI {ciLow?.toFixed(0)}% to {ciHigh?.toFixed(0)}%)
            </span>
            , compared with similar towns in the same province.
          </>
        )}
      </p>
      <p className="mt-1 text-2xs text-text-faint">
        <span className="num">{towns}</span> towns with a completed project ·{" "}
        {preTrendOk ? "No difference before completion (pre-trend check passed)" : "Pre-trend check failed: read with caution"}
      </p>
      {points.length ? (
        <div className="mt-3">
          <EventStudyMini points={points} />
        </div>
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
      <SourceCaption
        sources={[
          { label: "DSWD DROMIC via sakuna", license: "CC BY 4.0", href: "https://github.com/OrcaDS/sakuna" },
          { label: "BetterGov DPWH contracts" },
        ]}
      />
    </article>
  );
}
