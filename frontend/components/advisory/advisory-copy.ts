/* Opening paragraphs for the numbered sections of the printed advisory. Each one is three to five plain
   sentences built only from values POST /advise returns (section 4's is in components/impact); amounts use the one-decimal ₱M/₱B prose format.
   The wording stays systemic: it describes the plan and the rules, never the people or offices behind it. */

import type { AdviseResponse, Check } from "@/lib/api/types";

import { areaName, checkTone, isQrf, joinHazards, pesoShort, sharePct, STATUS } from "./advisory-format";

const capitalize = (text: string) => (text ? `${text[0].toUpperCase()}${text.slice(1)}` : text);

/** "the City of Valenzuela", or the municipality's name as it stands. */
function lguName(advice: Pick<AdviseResponse, "name">): string {
  const name = advice.name.trim();
  return /^(City|Municipality|Province) of /.test(name) ? `the ${name}` : name;
}

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

/** Counts up to ten in words, as plan documents write them; larger counts as figures. */
function count(n: number): string {
  return WORDS[n] ?? n.toLocaleString("en-PH");
}

/** "a, b and c". */
function joinList(items: string[]): string {
  return items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : (items[0] ?? "");
}

/* ---------- 1. Revenue basis ---------- */

/** Pesos within ₱1 count as equal, since the API works in fractional pesos. */
function compareToFloor(advice: AdviseResponse): "equal" | "above" | "below" {
  const gap = advice.proposed_total - advice.floor_amount;
  return Math.abs(gap) < 1 ? "equal" : gap > 0 ? "above" : "below";
}

export function revenueIntro(advice: AdviseResponse): string {
  const position = compareToFloor(advice);
  const raised = Math.round(advice.recommended_total) !== Math.round(advice.proposed_total);
  return [
    `The estimated regular revenue of ${lguName(advice)} for FY ${advice.fiscal_year} is ${pesoShort(advice.est_regular_revenue)}.`,
    advice.revenue_is_projection
      ? "This estimate projects the latest Annual Regular Income reported to BLGF forward at its recent average growth rate."
      : "This figure is the budget estimate entered for this plan.",
    `RA 10121 sets aside at least 5% of regular revenue as the LDRRMF, which comes to ${pesoShort(advice.floor_amount)}.`,
    position === "equal"
      ? `The proposed LDRRMF of ${pesoShort(advice.proposed_total)} is equal to this floor.`
      : position === "above"
        ? `The proposed LDRRMF of ${pesoShort(advice.proposed_total)} is above this floor.`
        : `The proposed LDRRMF of ${pesoShort(advice.proposed_total)} is below this floor${raised ? `, so the advisory recommends ${pesoShort(advice.recommended_total)}` : ""}.`,
    advice.revenue_is_projection
      ? "Because the 5% applies to the Local Finance Committee's estimate, enter that estimate in the plan form when it is available."
      : null,
  ]
    .filter(Boolean)
    .join(" ");
}

/* ---------- 2. Plan checks ---------- */

function checkName(check: Check): string {
  if (check.id === "P1") return "the 5% floor check";
  if (check.id === "P2") return "the Quick Response Fund check";
  return `the check that ${check.rule.toLowerCase()}`;
}

export function checksIntro(advice: AdviseResponse): string {
  const readings = advice.checks.map((c) => `${checkName(c)} reads ${STATUS[checkTone(c.status)]}`);
  return [
    "This section tests the proposed fund against the rules that apply to every LDRRMF and cites the legal basis of each rule.",
    readings.length ? `For ${lguName(advice)}, ${joinList(readings)}.` : null,
    "Meets means the plan satisfies the rule, At the floor means the fund sits close to 5%, and Below floor means it is short of the minimum.",
    "The 5% is a floor and not a target, so size the fund to the needs in the LDRRM plan.",
  ]
    .filter(Boolean)
    .join(" ");
}

/* ---------- 3. Allocation ---------- */

export function allocationIntro(advice: AdviseResponse): string {
  const qrf = advice.allocation.find((line) => isQrf(line.area));
  const rest = advice.allocation.filter((line) => !isQrf(line.area));
  const restShares = rest.map((line) => `${areaName(line.area).toLowerCase()} ${sharePct(line.share_pct)}`);
  return [
    `The recommended LDRRMF of ${pesoShort(advice.recommended_total)} is divided into ${count(advice.allocation.length)} parts.`,
    qrf
      ? `The Quick Response Fund takes ${sharePct(qrf.share_pct)}, or ${pesoShort(qrf.amount)}, as the law requires, and is held for relief and recovery.`
      : null,
    rest.length
      ? `The rest is split by a rule table on this LGU's hazard exposure and vulnerability classes, giving ${joinList(restShares)} of the total.`
      : null,
  ]
    .filter(Boolean)
    .join(" ");
}

/* ---------- 5. Structural works ---------- */

/** Subject and verb for how many of the `n` options fit: "It does not fit", "None of them fit", "One of them fits". */
function fitSubject(fits: number, n: number): string {
  if (n === 1) return fits ? "It fits" : "It does not fit";
  if (fits === 0) return "None of them fit";
  if (fits === n) return "All of them fit";
  return `${capitalize(count(fits))} of them ${fits === 1 ? "fits" : "fit"}`;
}

export function interventionsIntro(advice: AdviseResponse): string {
  const hazards = joinHazards(advice.risk_basis.hazards_used);
  const used = new Set(advice.risk_basis.hazards_used);
  const facts = advice.risk_basis.hazards.filter((r) => used.has(r.hazard)).map((r) => r.fact);
  const n = advice.interventions.length;
  const fits = advice.interventions.filter((o) => o.fit === "fits_ldrrmf").length;
  const mitigation = advice.allocation.find((line) => line.area === "Prevention and mitigation");
  return [
    `Structural works for ${hazards || "the selected hazards"} are an eligible use of the 70% fund under RA 10121 and NDRRMC-DBM-DILG JMC No. 2013-1.`,
    facts.length ? `In ${lguName(advice)}, ${joinList(facts)}, according to NOAH hazard maps.` : null,
    n
      ? `The table lists ${count(n)} ${n === 1 ? "type" : "types"} of work with typical DPWH contract costs, build times and the number completed in peer LGUs over the last five years.`
      : null,
    n && mitigation
      ? `${fitSubject(fits, n)} within the prevention and mitigation share of ${pesoShort(mitigation.amount)}, which is what the Fit column shows.`
      : null,
    "See section 4 for national flood-control works already completed in the LGU.",
    "These are planning references for sizing projects, not a recommendation of any one project or contractor.",
  ]
    .filter(Boolean)
    .join(" ");
}

/* ---------- 6. Non-structural options ---------- */

export function nonStructuralIntro(advice: AdviseResponse): string {
  const counts = new Map<string, number>();
  for (const option of advice.non_structural) counts.set(option.thematic_area, (counts.get(option.thematic_area) ?? 0) + 1);
  const priorities = advice.non_structural.filter((o) => o.priority).length;
  const bases = [...new Set(advice.non_structural.map((o) => o.citation.code))];
  return [
    "Non-structural measures reduce risk through warning, planning, training and risk transfer rather than construction.",
    counts.size
      ? `The ${count(advice.non_structural.length)} measures below are grouped by phase: ${joinList([...counts].map(([area, k]) => `${count(k)} under ${area.toLowerCase()}`))}.`
      : null,
    priorities ? `${priorities === 1 ? "One is" : `${capitalize(count(priorities))} are`} marked as a priority for this LGU, with the reason given beneath it.` : null,
    "They carry no peso amounts because there is no open cost data for them, so they are costed locally when the plan is prepared.",
    bases.length ? `They are eligible uses under ${joinList(bases)}.` : null,
  ]
    .filter(Boolean)
    .join(" ");
}

/* ---------- 7. Actions ---------- */

export function actionsIntro(advice: AdviseResponse): string {
  const n = advice.actions.length;
  return [
    `These ${n === 1 ? "step turns" : `${count(n)} steps turn`} the checks and options above into work for the LDRRMO and the Budget Office.`,
    "Steps that follow from the plan checks come first, followed by steps on spending and structural works and then standing good practice.",
    "Each step names its legal basis, and the references point to the check or section that holds the figures.",
  ].join(" ");
}

/* ---------- 8. Notes ---------- */

export const NOTES_INTRO = [
  "This section records the limits of the analysis and the public data behind it.",
  "Revenue and fund figures come from BLGF reports, intervention costs from DPWH contracts, and hazard and population figures from NOAH and PSA.",
  "The advisory applies published rules to these data and does not audit any project, LGU or contractor.",
  "Where a local figure is available, such as the Local Finance Committee's revenue estimate, use it in place of the figure shown here.",
].join(" ");

/* ---------- 9. Sign-off ---------- */

export const SIGNOFF_INTRO = [
  "The LDRRMO prepares the LDRRMF plan and the Budget Officer reviews it against the figures in this advisory.",
  "Signing records that both offices have read the advisory and considered its checks and recommended actions.",
  "It does not certify compliance with RA 10121, because this advisory is not a legal ruling.",
].join(" ");
