/* Pieces of a POST /advise result shared by the Improve tab and the printable advisory,
   so both say the same thing in the same words. */

import { ActionItem, AllocationBar, ComplianceRow, type Fit } from "@/components/ui";
import type { Action, AdviseResponse, AllocationLine, Check, FitLabel } from "@/lib/api/types";
import { checkDisplay } from "@/lib/checks";
import { compactPHP } from "@/lib/design/tokens";
import { hazardLabel } from "@/lib/plan";

export const ADVISORY_LABEL = "Advisory with legal citations, not a legal ruling (COA, DBM, DILG and the courts rule).";

export const INCOME_BASE_CAVEAT =
  "Projection of Annual Regular Income (RA 11964 IRR: realized regular-source revenue including the NTA, from the SRE submitted to BLGF), grown at its recent average rate. RA 10121 applies 5% to the Local Finance Committee's estimate: enter it in the plan form when available.";

// The API's notes already say that intervention costs are national DPWH contracts, not LGU-funded items.
export const KEY_LIMITATIONS = [
  "BLGF does not itemize how the LDRRMF is used, so the thematic split is a rule-based template, not a peer benchmark.",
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
  "Prevention and mitigation": "#a8bf5c",
  Preparedness: "#f2b635",
  "Rehabilitation and recovery": "#ece2ce",
};
const QRF_COLOR = "#6e7a4a";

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

export function allocationTemplateNote(template: string): string {
  return `Rule-based ${template.replace(/ template$/, "")} template for the 70% fund: BLGF has no thematic breakdown to benchmark against. Adjust it to your local DRRM plan.`;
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
