/* Pieces of a POST /advise result shared by the Improve tab and the printable advisory,
   so both say the same thing in the same words. */

import { ActionItem, AllocationBar, ComplianceRow, ScoreBadge, type Fit } from "@/components/ui";
import type {
  Action,
  AdviseResponse,
  AllocationLine,
  Beneficiaries,
  BeneficiaryGroup,
  Check,
  FitLabel,
  RiskBasis,
  Timeliness,
} from "@/lib/api/types";
import { checkDisplay } from "@/lib/checks";
import { compactPHP } from "@/lib/design/tokens";
import { formatRegionalClass } from "@/lib/format";
import { hazardLabel } from "@/lib/plan";

export const ADVISORY_LABEL = "Advisory with legal citations, not a legal ruling (COA, DBM, DILG and the courts rule).";

export const INCOME_BASE_CAVEAT =
  "Projection of Annual Regular Income (RA 11964 IRR: realized regular-source revenue including the NTA, from the SRE submitted to BLGF), grown at its recent average rate. RA 10121 applies 5% to the Local Finance Committee's estimate: enter it in the plan form when available.";

// The API's notes already say that intervention costs are national DPWH contracts, not LGU-funded items.
export const KEY_LIMITATIONS = [
  "BLGF does not itemize how the LDRRMF is used, so the thematic split comes from a rule table on hazard and vulnerability classes, not a peer benchmark.",
  "Non-structural options carry no peso amounts because there is no open cost data for them.",
];

export const ADVICE_SOURCES = [
  { label: "BLGF LDRRMF and Annual Regular Income, 2018–2025 (ICARE 2026 starter data)" },
  { label: "BetterGov flood control projects and DPWH contracts (ICARE 2026 starter data)" },
  { label: "RA 10121, Sec. 21", href: "https://lawphil.net/statutes/repacts/ra2010/ra_10121_2010.html" },
  { label: "NDRRMC-DBM-DILG JMC No. 2013-1" },
];

/** ADVICE_SOURCES plus the price index used to restate intervention costs, when the API used one. */
export function adviceSources(advice: AdviseResponse) {
  if (!advice.cost_price_source_url) return ADVICE_SOURCES;
  return [...ADVICE_SOURCES, { label: `Intervention costs in ${advice.cost_price_basis}`, href: advice.cost_price_source_url }];
}

/* ---------- Revenue basis ---------- */

export function revenueBasisText(advice: Pick<AdviseResponse, "revenue_is_projection" | "fiscal_year">): string {
  return advice.revenue_is_projection
    ? `Projected for FY ${advice.fiscal_year} from actual Annual Regular Income (BLGF).`
    : "Entered by the user (budget estimate).";
}

/* ---------- Plan checks ---------- */

export function PlanChecks({ checks }: { checks: Check[] }) {
  return (
    <div>
      {checks.map((check) => {
        const display = checkDisplay(check.status);
        return (
          <ComplianceRow
            key={check.id}
            rule={check.rule}
            detail={check.detail}
            status={display.status}
            statusLabel={display.label}
            nextStep={check.next_step}
            citation={check.citation?.code}
            citationText={check.citation?.text}
          />
        );
      })}
    </div>
  );
}

/* ---------- Allocation ---------- */

// Same colours as the /design reference. The QRF is darkest because its share is fixed by law.
const AREA_COLORS: Record<string, string> = {
  "Prevention and mitigation": "#a35139",
  Preparedness: "#ffb162",
  "Rehabilitation and recovery": "#c9c1b1",
};
const QRF_COLOR = "#2c3b4d";

function allocationParts(lines: AllocationLine[]) {
  return lines.map((line) => {
    const isQrf = line.area.startsWith("Quick Response Fund");
    return {
      label: line.area,
      amount: line.amount,
      color: isQrf ? QRF_COLOR : (AREA_COLORS[line.area] ?? "var(--series-national)"),
      note: isQrf ? "Fixed by law" : undefined,
    };
  });
}

export function AllocationSummary({
  advice,
  format = compactPHP,
}: {
  advice: Pick<AdviseResponse, "allocation" | "allocation_template" | "recommended_total">;
  format?: (amount: number) => string;
}) {
  return (
    <AllocationBar
      total={advice.recommended_total}
      parts={allocationParts(advice.allocation)}
      format={format}
      ariaLabel={`Recommended LDRRMF split, ${advice.allocation_template}`}
    />
  );
}

const SPLIT_CAVEAT =
  "The split follows a rule table, not a benchmark: BLGF has no thematic breakdown to compare with. Adjust it to your local DRRM plan.";

/** Why the 70% fund is split this way (from the API's rule table A7), then the caveat. */
export function allocationBasisNote(advice: Pick<AdviseResponse, "risk_basis">): string {
  return `${advice.risk_basis.split_reason} ${SPLIT_CAVEAT}`;
}

/* ---------- Risk basis ---------- */

/** Facts for the hazards in the plan, e.g. "16% of residents live in medium or high 100-year flood zones". */
export function planHazardFacts(basis: RiskBasis): string[] {
  const used = new Set(basis.hazards_used);
  return basis.hazards.filter((r) => used.has(r.hazard)).map((r) => r.fact);
}

/** An option's hazard fact, only when it adds something to the plan's hazard facts (stated once above the list). */
export function optionHazardFact(fact: string | null, basis: RiskBasis): string | null {
  return fact && !planHazardFacts(basis).includes(fact) ? fact : null;
}

/** The hazard readings and vulnerability class that set the hazards ticked and the 70% split. */
export function RiskBasisSummary({ basis }: { basis: RiskBasis }) {
  const used = new Set(basis.hazards_used);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {basis.hazards.map((r) => (
          <ScoreBadge
            key={r.hazard}
            label={`${hazardLabel(r.hazard).replace(/^./, (c) => c.toUpperCase())} ${r.measure === "people" ? "exposure" : "hazard"}`}
            value={r.hazard_class}
          />
        ))}
        <ScoreBadge
          label="Vulnerability"
          value={basis.vulnerability_class}
          text={formatRegionalClass(basis.vulnerability_class, basis.vulnerability_class_within_region)}
        />
      </div>
      {basis.hazards.length ? (
        <ul className="space-y-1">
          {basis.hazards
            .filter((r) => used.has(r.hazard))
            .map((r) => (
              <li key={r.hazard} className="text-2xs text-text-muted">
                {r.fact[0].toUpperCase() + r.fact.slice(1)} (NOAH).
              </li>
            ))}
        </ul>
      ) : (
        <p className="text-2xs text-text-muted">No NOAH hazard map covers this LGU yet.</p>
      )}
    </div>
  );
}

/* ---------- Interventions ---------- */

export const FIT_TO_CARD: Record<FitLabel, Fit> = {
  fits_ldrrmf: "fits",
  needs_co_financing: "cofinance",
  national_scale: "national",
};

export const FIT_SHORT_LABEL: Record<FitLabel, string> = {
  fits_ldrrmf: "Fits the LDRRMF",
  needs_co_financing: "Needs co-financing",
  national_scale: "National scale",
};

export function hazardList(hazards: string[]): string {
  const labels = hazards.map(hazardLabel);
  return labels.length > 1 ? `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}` : (labels[0] ?? "");
}

/* ---------- Timeliness (typical build time from completed DPWH contracts) ---------- */

const DAYS_PER_MONTH = 30.4;

/** "about 8 months", or weeks for short works. */
export function durationText(days: number): string {
  if (days < 60) return `about ${Math.max(1, Math.round(days / 7))} weeks`;
  const months = Math.round(days / DAYS_PER_MONTH);
  return `about ${months} month${months === 1 ? "" : "s"}`;
}

/** "About 8 months to build · 93% finished on time, 4% over a month late". */
export function timelinessText(t: Timeliness): string {
  const build = durationText(t.actual_days_median);
  return `${build[0].toUpperCase()}${build.slice(1)} to build · ${Math.round(t.on_time_pct)}% finished on time, ${Math.round(t.late_30_pct)}% over a month late`;
}

/** "National Capital Region (NCR), 491 completed contracts" (or "the Philippines" when the region has too few). */
export function timelinessBasis(t: Timeliness): string {
  return `${t.area}, ${t.n_projects.toLocaleString()} completed contracts`;
}

export const TIMELINESS_NOTE =
  "On time = finished no later than 7 days after the contract's target date. Completed DPWH contracts only (2022–2025), so works still running late are not counted. Typical durations for planning procurement, not a rating of any project or contractor.";

/* ---------- Potential beneficiaries ---------- */

export const BENEFICIARY_SOURCES = [
  { label: "PSA 2020 Census of Population" },
  { label: "PSA 2021 small area poverty estimates" },
  { label: "UPRI Project NOAH hazard maps", href: "https://noah.up.edu.ph", license: "ODbL 1.0" },
  {
    label: "Meta High Resolution Population Density Maps 2020",
    href: "https://data.humdata.org/dataset/philippines-high-resolution-population-density-maps-demographic-estimates",
    license: "CC BY 4.0",
  },
];

/** "718,400 residents in flood zones" or "Up to 249,415 residents (whole population)". */
export function beneficiaryHeadline(group: BeneficiaryGroup): string {
  const people = group.people.toLocaleString();
  if (group.hazard === null) return `${people} residents`;
  if (group.measure === "in_zone") return `${people} residents in medium or high zones`;
  return `Up to ${people} residents (whole population)`;
}

/** "Older people 47,400 · Under 5 67,300 · Below poverty line 12,100", leaving out groups without data. */
export function beneficiaryGroups(group: BeneficiaryGroup): string | null {
  const parts = [
    ["Older people (60+)", group.older_people],
    ["Under 5", group.under5],
    ["Below poverty line", group.poor],
  ]
    .filter(([, value]) => value != null)
    .map(([label, value]) => `${label} ~${(value as number).toLocaleString()}`);
  return parts.length ? parts.join(" · ") : null;
}

/** Every group in display order: structural works per hazard, then non-structural measures. */
export function beneficiaryRows(b: Beneficiaries): BeneficiaryGroup[] {
  return [...b.structural, b.non_structural];
}

/** Learn tab list: who could benefit from each kind of measure in the plan. */
export function BeneficiariesSummary({ beneficiaries }: { beneficiaries: Beneficiaries }) {
  return (
    <ul className="space-y-3">
      {beneficiaryRows(beneficiaries).map((group) => {
        const groups = beneficiaryGroups(group);
        return (
          <li key={group.label} className="text-sm text-text">
            <span className="font-semibold">{group.label}:</span> <span className="num">{beneficiaryHeadline(group)}</span>
            {groups ? <span className="block text-2xs text-text-muted">{groups}</span> : null}
            <span className="block text-2xs text-text-faint">{group.basis}</span>
          </li>
        );
      })}
    </ul>
  );
}

/* ---------- Actions (3–5 from the API, each with its legal basis) ---------- */

export function ActionList({ actions }: { actions: Action[] }) {
  return (
    <ol className="space-y-2">
      {actions.map((action, index) => (
        <ActionItem
          key={action.text}
          priority={index + 1}
          action={action.text}
          citation={action.citation.code}
          citationText={action.citation.text}
        />
      ))}
    </ol>
  );
}
