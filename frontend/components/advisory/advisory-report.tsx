"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import {
  adviceSources,
  allocationBasisNote,
  BENEFICIARY_SOURCES,
  beneficiaryRows,
  durationText,
  INCOME_BASE_CAVEAT,
  optionHazardFact,
  planHazardFacts,
  revenueBasisText,
  TIMELINESS_NOTE,
} from "@/components/advice/advice-parts";
import { ApiErrorState, SectionSkeleton } from "@/components/explorer/api-state";
import { Button, buttonClasses, Icon } from "@/components/ui";
import { useAdvice, useLgu } from "@/lib/api/hooks";
import type { AdviseResponse, LguHeader, NonStructuralOption } from "@/lib/api/types";
import type { PlanInputs } from "@/lib/plan";

import {
  actionText,
  areaName,
  checkTone,
  extraHazards,
  FIT_LABEL,
  interventionHeading,
  isQrf,
  noteLines,
  pesoFull,
  pesoShort,
  placeLine,
  sharePct,
} from "./advisory-format";
import { AllocationBar, StatusMark, Swatch } from "./advisory-parts";
import styles from "./advisory.module.css";

/* Page margins (they fit both A4 and Letter, so the user's paper choice applies), a running header from
   page 2 and a "Page X of Y" footer, all in @page margin boxes. Inline because they carry the LGU and date.
   Chrome leaves out its own header and footer text when the page fills every margin box, so the unused
   boxes are set to empty content. */
function pageCss(advice: AdviseResponse, generatedOn: string): string {
  const css = (text: string) => JSON.stringify(text);
  const running = css(`LDRRMF Plan Advisory · ${advice.name.trim()} · FY ${advice.fiscal_year}`);
  const footer = `"Page " counter(page) " of " counter(pages) ${css(` · Generated ${generatedOn}`)}`;
  const font = "font: 8pt Arial, Helvetica, sans-serif; color: #4a5040;";
  return `
@page {
  margin: 16mm 15mm 18mm;
  @top-left { content: ${running}; ${font} }
  @top-center { content: ""; }
  @top-right { content: ""; }
  @bottom-left { content: ""; }
  @bottom-right { content: ""; }
  @bottom-center { content: ${footer}; ${font} }
}
@page :first {
  @top-left { content: ""; }
}
@media print { html, body { background: #ffffff !important; } }`;
}

function Section({ n, title, children, className }: { n: number; title: string; children: ReactNode; className?: string }) {
  return (
    <section className={[styles.section, className].filter(Boolean).join(" ")} aria-labelledby={`s${n}`}>
      <h2 id={`s${n}`} className={styles.heading}>
        <span className={styles.headingNumber}>{n}.</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Header({ advice, lgu, generatedOn }: { advice: AdviseResponse; lgu: LguHeader | undefined; generatedOn: string }) {
  const place = placeLine(lgu);
  return (
    <header className={styles.header}>
      <p className={styles.brand}>AGAPe</p>
      <h1 className={styles.title}>LDRRMF Plan Advisory</h1>
      <p className={styles.lgu}>
        {advice.name.trim()} · FY {advice.fiscal_year}
      </p>
      <p className={styles.meta}>
        {place ? `${place} · ` : null}PSGC {advice.psgc} · Generated {generatedOn}
      </p>
      <p className={styles.disclaimer}>Advisory only, not a legal ruling.</p>
    </header>
  );
}

function RevenueBasis({ advice }: { advice: AdviseResponse }) {
  // Recommended only adds information when the API raised the proposal (to the floor).
  const showRecommended = Math.round(advice.recommended_total) !== Math.round(advice.proposed_total);
  return (
    <Section n={1} title="Revenue basis and LDRRMF total">
      <table className={`${styles.table} ${styles.figures}`}>
        <thead>
          <tr>
            <th scope="col">Figure</th>
            <th scope="col" className={styles.num}>Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Estimated regular revenue</th>
            <td className={styles.num}>{pesoFull(advice.est_regular_revenue)}</td>
          </tr>
          <tr>
            <th scope="row">5% floor</th>
            <td className={styles.num}>{pesoFull(advice.floor_amount)}</td>
          </tr>
          <tr>
            <th scope="row">Proposed LDRRMF</th>
            <td className={styles.num}>{pesoFull(advice.proposed_total)}</td>
          </tr>
          {showRecommended ? (
            <tr>
              <th scope="row">Recommended LDRRMF</th>
              <td className={styles.num}>{pesoFull(advice.recommended_total)}</td>
            </tr>
          ) : null}
        </tbody>
      </table>
      <p className={styles.note}>{advice.revenue_is_projection ? INCOME_BASE_CAVEAT : revenueBasisText(advice)}</p>
    </Section>
  );
}

function PlanChecks({ advice }: { advice: AdviseResponse }) {
  return (
    <Section n={2} title="Plan checks">
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Status</th>
            <th scope="col">Rule</th>
            <th scope="col">Result</th>
            <th scope="col">Legal basis</th>
          </tr>
        </thead>
        <tbody>
          {advice.checks.map((check) => (
            <tr key={check.id}>
              <td className={styles.nowrap}>
                <StatusMark tone={checkTone(check.status)} />
              </td>
              <td>{check.rule}</td>
              <td>{check.detail}</td>
              <td className={styles.nowrap}>{check.citation?.code ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={styles.callout}>
        <strong>5% is a floor, not a target:</strong> size the fund to the needs in the LDRRM plan.
      </p>
    </Section>
  );
}

function Allocation({ advice }: { advice: AdviseResponse }) {
  const shareTotal = advice.allocation.reduce((sum, line) => sum + line.share_pct, 0);
  return (
    <Section n={3} title="Recommended allocation">
      <AllocationBar lines={advice.allocation} />
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Component</th>
            <th scope="col" className={styles.num}>Amount</th>
            <th scope="col" className={styles.num}>Share</th>
            <th scope="col">Note</th>
          </tr>
        </thead>
        <tbody>
          {advice.allocation.map((line) => (
            <tr key={line.area}>
              <th scope="row">
                <Swatch area={line.area} />
                {areaName(line.area)}
              </th>
              <td className={styles.num}>{pesoFull(line.amount)}</td>
              <td className={styles.num}>{sharePct(line.share_pct)}</td>
              <td>{isQrf(line.area) ? "Fixed by law" : null}</td>
            </tr>
          ))}
          <tr className={styles.total}>
            <td>Total LDRRMF</td>
            <td className={styles.num}>{pesoFull(advice.recommended_total)}</td>
            <td className={styles.num}>{sharePct(shareTotal)}</td>
            <td />
          </tr>
        </tbody>
      </table>
      <p className={styles.note}>
        <strong>Basis:</strong> {allocationBasisNote(advice)}
      </p>
    </Section>
  );
}

/** Which completed contracts the build times come from: the region, the country, or the region with a national fallback. */
function timelinessScope(advice: AdviseResponse): string | null {
  const shown = advice.interventions.flatMap((o) => (o.timeliness ? [o.timeliness] : []));
  const region = shown.find((t) => t.scope === "region")?.area;
  const national = shown.some((t) => t.scope === "national");
  if (region && national) return `${region} (the Philippines for types with fewer than 20 contracts there)`;
  return region ?? (national ? "the Philippines" : null);
}

/** Potential beneficiaries table at the end of section 4: who lives where each kind of measure would apply. */
function Beneficiaries({ advice }: { advice: AdviseResponse }) {
  const rows = beneficiaryRows(advice.beneficiaries);
  const count = (value: number | null) => (value == null ? "—" : `~${value.toLocaleString()}`);
  return (
    <div className={styles.keepTogether} style={{ marginTop: "10pt" }}>
      <h3 className={styles.columnHeading}>Potential beneficiaries</h3>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Measure</th>
            <th scope="col" className={styles.num}>People</th>
            <th scope="col" className={styles.num}>Aged 60+</th>
            <th scope="col" className={styles.num}>Under 5</th>
            <th scope="col" className={styles.num}>Below poverty line</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((group) => (
            <tr key={group.label}>
              <td>
                {group.label}
                <span className={styles.secondary}>
                  {group.hazard === null
                    ? "Whole population"
                    : group.measure === "in_zone"
                      ? "In medium or high hazard zones"
                      : "Upper bound: whole population"}
                </span>
              </td>
              <td className={styles.num}>{group.people.toLocaleString()}</td>
              <td className={styles.num}>{count(group.older_people)}</td>
              <td className={styles.num}>{count(group.under5)}</td>
              <td className={styles.num}>{count(group.poor)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={styles.note}>
        {advice.beneficiaries.caveat} {[...new Set(rows.map((g) => g.basis))].join(" ")} Sources:{" "}
        {BENEFICIARY_SOURCES.map((s) => s.label).join("; ")}.
      </p>
    </div>
  );
}

function Interventions({ advice, hazards }: { advice: AdviseResponse; hazards: string[] }) {
  const fits = [...new Set(advice.interventions.map((o) => o.fit))];
  const timelinessArea = timelinessScope(advice);
  return (
    <Section n={4} title={interventionHeading(hazards)} className={styles.pageBreak}>
      <p className={styles.prose}>
        These are eligible prevention and mitigation works under the 70% fund (RA 10121, Sec. 21; NDRRMC-DBM-DILG JMC 2013-1), with
        typical DPWH costs to size them. They are not a recommendation of any one project.
      </p>
      {planHazardFacts(advice.risk_basis).length ? (
        <p className={styles.prose}>
          <strong>Hazard here:</strong> {planHazardFacts(advice.risk_basis).join("; ")} (NOAH).
        </p>
      ) : null}
      {advice.interventions.length ? (
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Intervention</th>
              <th scope="col" className={styles.num}>Median</th>
              <th scope="col" className={styles.num}>
                Typical range
                <span className={styles.secondary}>P25–P75</span>
              </th>
              <th scope="col" className={styles.num} title="Median actual build time of completed DPWH contracts">
                Build time
                <span className={styles.secondary}>On time</span>
              </th>
              <th scope="col" className={styles.num} title="Completed in peer LGUs in the last 5 years">
                Peers
                <span className={styles.secondary}>5Y</span>
              </th>
              <th scope="col">Fit</th>
            </tr>
          </thead>
          <tbody>
            {advice.interventions.map((o) => {
              const extra = extraHazards(o.hazards, hazards);
              const fact = optionHazardFact(o.hazard_fact, advice.risk_basis);
              return (
                <tr key={o.intervention_type}>
                  <td>
                    {o.intervention_type}
                    {extra ? ` (${extra})` : null}
                    {fact ? <span className={styles.secondary}>{fact}</span> : null}
                  </td>
                  <td className={styles.num}>{pesoShort(o.cost_median)}</td>
                  <td className={styles.num}>
                    {pesoShort(o.cost_p25)}–{pesoShort(o.cost_p75)}
                  </td>
                  <td className={styles.num}>
                    {o.timeliness ? (
                      <>
                        {durationText(o.timeliness.actual_days_median).replace("about ", "~")}
                        <span className={styles.secondary}>{Math.round(o.timeliness.on_time_pct)}%</span>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className={styles.num}>{o.peer_projects_last_5y}</td>
                  <td className={styles.nowrap}>{FIT_LABEL[o.fit].short}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <p>No DPWH cost data for the selected hazards.</p>
      )}
      {fits.length ? (
        <p className={styles.prose}>
          <strong>Fit:</strong>{" "}
          {fits.map((fit, i) => (
            <span key={fit}>
              {i ? "; " : null}
              {/* "Fits" reads as the start of its own legend; the other labels are spelled out. */}
              {fit === "fits_ldrrmf" ? FIT_LABEL[fit].legend : `${FIT_LABEL[fit].short}: ${FIT_LABEL[fit].legend}`}
            </span>
          ))}
          .
        </p>
      ) : null}
      <p className={styles.note}>
        Cost per project from DPWH contracts, in {advice.cost_price_basis}. Fit compares the P25 cost with the prevention and mitigation
        share.
        {timelinessArea ? ` Build time and on-time share from completed contracts in ${timelinessArea}. ${TIMELINESS_NOTE}` : null}
      </p>
      <Beneficiaries advice={advice} />
    </Section>
  );
}

function NonStructural({ advice }: { advice: AdviseResponse }) {
  // Grouped by phase, in the order the API first lists each phase (priority items come first).
  const groups = new Map<string, NonStructuralOption[]>();
  for (const option of advice.non_structural) groups.set(option.thematic_area, [...(groups.get(option.thematic_area) ?? []), option]);
  const bases = [...new Set(advice.non_structural.map((o) => o.citation.code))];
  return (
    <Section n={5} title="Non-structural options" className={styles.keepTogether}>
      <div className={styles.columns}>
        {[...groups].map(([area, items]) => (
          <div key={area}>
            <h3 className={styles.columnHeading}>{area}</h3>
            <ul className={styles.bullets}>
              {items.map((option) => (
                <li key={option.item}>
                  {option.priority ? <strong>Priority: </strong> : null}
                  {option.item}
                  {option.reason ? <span className={styles.secondary}>{option.reason}</span> : null}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className={styles.note}>
        No peso amounts; no open cost data.
        {bases.length ? (
          <>
            <br />
            Basis: {bases.join("; ")}
          </>
        ) : null}
      </p>
    </Section>
  );
}

function Actions({ advice }: { advice: AdviseResponse }) {
  return (
    <Section n={6} title="Recommended actions">
      <ol className={styles.numbered}>
        {advice.actions.map((action) => (
          <li key={action.text}>
            <span className={styles.actionText}>{actionText(action, advice.checks)}</span>
            <span className={styles.secondary}>Basis: {action.citation.code}</span>
          </li>
        ))}
      </ol>
    </Section>
  );
}

function Notes({ advice }: { advice: AdviseResponse }) {
  const sources = adviceSources(advice);
  return (
    <Section n={7} title="Notes, sources and limitations">
      <ol className={styles.notes}>
        {noteLines(advice).map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ol>
      <p className={styles.note}>
        <strong>Source:</strong>{" "}
        {sources.map((source, i) => (
          <span key={source.label}>
            {i ? "; " : null}
            {source.href ? <a href={source.href}>{source.label}</a> : source.label}
            {"license" in source && source.license ? ` (${source.license})` : null}
          </span>
        ))}
      </p>
    </Section>
  );
}

function SignOff() {
  return (
    <Section n={8} title="Sign-off" className={styles.keepTogether}>
      <div className={styles.signoff}>
        {["Prepared by (LDRRMO)", "Reviewed by (Budget Officer)"].map((role) => (
          <div key={role}>
            <p className={styles.signRole}>{role}</p>
            <div className={styles.signLine} />
            <p className={styles.signCaption}>Signature</p>
            <div className={styles.signFields}>
              <span className={styles.field}>Name:</span>
              <span className={styles.field}>Date:</span>
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}

function Report({ advice, lgu, generatedOn }: { advice: AdviseResponse; lgu: LguHeader | undefined; generatedOn: string }) {
  return (
    <article className={styles.doc}>
      <style>{pageCss(advice, generatedOn)}</style>
      <Header advice={advice} lgu={lgu} generatedOn={generatedOn} />
      <RevenueBasis advice={advice} />
      <PlanChecks advice={advice} />
      <Allocation advice={advice} />
      <Interventions advice={advice} hazards={advice.risk_basis.hazards_used} />
      <NonStructural advice={advice} />
      <Actions advice={advice} />
      <Notes advice={advice} />
      <SignOff />
    </article>
  );
}

/** Printable advisory for one LGU and one plan (inputs from the URL). */
export function AdvisoryReport({ psgc, inputs, generatedOn }: { psgc: string; inputs: PlanInputs; generatedOn: string }) {
  const advice = useAdvice(psgc, inputs);
  const lgu = useLgu(psgc);
  return (
    <main className={styles.desk}>
      <div className={`no-print ${styles.toolbar}`}>
        <Link href={`/?lgu=${psgc}`} className={buttonClasses({ variant: "ghost", size: "sm" })}>
          <Icon name="map" />
          Back to map
        </Link>
        <Button variant="primary" size="sm" onClick={() => window.print()}>
          <Icon name="print" />
          Print / Save as PDF
        </Button>
      </div>
      <div className={styles.page}>
        {advice.error ? (
          <ApiErrorState error={advice.error} title="Could not prepare this advisory" />
        ) : advice.data ? (
          <Report advice={advice.data} lgu={lgu.data} generatedOn={generatedOn} />
        ) : (
          <SectionSkeleton lines={6} />
        )}
      </div>
    </main>
  );
}
