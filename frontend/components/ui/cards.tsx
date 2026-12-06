import { compactPHP } from "@/lib/design/tokens";
import { cn } from "./primitives";

export type Fit = "fits" | "cofinance" | "national";

const FIT: Record<Fit, { label: string; className: string }> = {
  fits: { label: "Fits the LDRRMF", className: "border-pass text-pass" },
  cofinance: { label: "Needs co-financing", className: "border-near text-near" },
  national: { label: "National-scale: coordinate with DPWH", className: "border-info text-info" },
};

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
  hazardFact,
  timing,
  timingBasis,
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
  /** Typical build time and on-time share, e.g. "About 8 months to build · 93% finished on time". */
  timing?: string | null;
  /** Where the timing comes from, e.g. "NCR, 491 completed contracts". */
  timingBasis?: string | null;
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
      {timing ? (
        <p className="mt-3 text-xs text-text">
          {timing}
          {timingBasis ? <span className="block text-2xs text-text-faint">{timingBasis}</span> : null}
        </p>
      ) : null}
      <p className="mt-3 text-2xs text-text-faint">
        Based on <span className="num">{projects.toLocaleString()}</span> DPWH contracts awarded 2018–2025
        {peerProjects != null ? (
          <>
            {" · "}
            <span className="num">{peerProjects.toLocaleString()}</span> in peer LGUs, last 5 years
          </>
        ) : null}
      </p>
    </article>
  );
}

