"use client";

// Living style guide: every design-system component with sample data.
// Sample values are illustrative only and must not be read as real findings.

import { useState } from "react";
import {
  ActionItem,
  AllocationBar,
  Button,
  Card,
  ComplianceRow,
  DetailSheet,
  InfoTooltip,
  LabeledSelect,
  MethodDialog,
  YearSlider,
  EmptyState,
  EvidenceCard,
  ExploratoryNote,
  HazardLayerToggles,
  IndicatorTable,
  InterventionCard,
  LguHeader,
  LguSearch,
  MapControls,
  MapLegend,
  MapTooltip,
  Panel,
  RadarChart,
  RankedBarList,
  ScoreBadge,
  SectionHeader,
  SegmentedControl,
  Skeleton,
  SourceCaption,
  StatTile,
  StatusPill,
  Tabs,
  TrendChart,
  type HazardLayer,
} from "@/components/ui";
import { HAZARD_COLORS, SCALE_COLORS } from "@/lib/design/tokens";

type MainTab = "monitor" | "evaluate" | "improve";
type EvalTab = "hazard" | "exposure" | "vulnerability" | "gap" | "evidence";

/** Local stand-in for GET /lgus?q= so the search demo works without the API. */
function filterSampleLgus(query: string) {
  const q = query.trim().toLowerCase();
  return SAMPLE_LGUS.filter((o) => o.name.toLowerCase().includes(q) || o.province.toLowerCase().includes(q) || o.psgc.startsWith(q));
}

const SAMPLE_LGUS = [
  { psgc: "1380700000", name: "Sample City A", province: "Sample District", region: "NCR" },
  { psgc: "1380800000", name: "Sample City B", province: "Sample District", region: "NCR" },
  { psgc: "0456170000", name: "Sample Municipality C", province: "Sample Province", region: "IV-A" },
];

export default function DesignSystemPage() {
  const [tab, setTab] = useState<MainTab>("monitor");
  const [evalTab, setEvalTab] = useState<EvalTab>("vulnerability");
  const [rp, setRp] = useState<"5" | "25" | "100">("100");
  const [layers, setLayers] = useState<HazardLayer[]>(["flood"]);
  const [layersOpen, setLayersOpen] = useState(true);
  const [year, setYear] = useState(2025);
  const [indicator, setIndicator] = useState<"risk" | "vulnerability" | "ldrrmf_share">("risk");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const sampleResults = filterSampleLgus(searchQuery);
  const noop = () => {};

  return (
    <main className="mx-auto w-full max-w-6xl space-y-10 p-8">
      <header>
        <p className="text-xs uppercase tracking-widest text-text-faint"><span className="normal-case">AGAPe</span> · Design system</p>
        <h1 className="mt-1 text-2xl font-semibold">Components and tokens</h1>
        <p className="mt-2 max-w-2xl text-sm text-text-muted">
          Calm by default, clear when something needs action. Sample data below is for layout only.
        </p>
      </header>

      <section>
        <SectionHeader title="Scale (1–5)" description="Shared by risk, hazard, exposure and vulnerability. Filled shapes only." />
        <div className="flex flex-wrap gap-2">
          {([1, 2, 3, 4, 5, null] as const).map((v) => (
            <ScoreBadge key={String(v)} label="Risk" value={v} />
          ))}
        </div>
        <SectionHeader title="Status" description="Rule checks only. Outlined with an icon, never filled." />
        <div className="flex flex-wrap gap-2">
          <StatusPill status="pass" />
          <StatusPill status="near" />
          <StatusPill status="below" />
          <StatusPill status="info" />
        </div>
      </section>

      <section className="map-demo grid gap-6 rounded-[var(--radius-xl)] p-6 lg:grid-cols-[18rem_1fr]">
        <div className="space-y-3">
          <LguSearch results={sampleResults} onQueryChange={setSearchQuery} onSelect={noop} />
          <SegmentedControl
            ariaLabel="Flood return period"
            value={rp}
            onChange={setRp}
            items={[
              { value: "5", label: "5-year" },
              { value: "25", label: "25-year" },
              { value: "100", label: "100-year" },
            ]}
          />
          <div className="glass rounded-[var(--radius-lg)] p-4">
            <HazardLayerToggles active={layers} onChange={setLayers} colors={HAZARD_COLORS} />
          </div>
          <div className="flex items-start gap-4">
            <MapControls onZoomIn={noop} onZoomOut={noop} onReset={noop} onToggleLayers={() => setLayersOpen(!layersOpen)} layersOpen={layersOpen} />
            <MapTooltip name="Sample City A" province="Sample District" value={4} label="Risk" />
          </div>
          <MapLegend title="Risk class" counts={{ 1: 12, 2: 88, 3: 610, 4: 702, 5: 210, na: 17 }} note="Risk is scored only where NOAH maps are loaded." />
        </div>

        <Panel variant="glass" className="overflow-hidden">
          <LguHeader
            name="Sample City A"
            meta="Sample District · NCR · PSGC 1380700000 · Population 000,000 (PSA 2020)"
            scores={[
              { label: "Risk", value: 4 },
              { label: "Hazard", value: 4 },
              { label: "Exposure", value: 5 },
              { label: "Vulnerability", value: 3 },
            ]}
            onClose={noop}
          />
          <div className="px-5 pt-2">
            <Tabs
              ariaLabel="LGU sections"
              value={tab}
              onChange={setTab}
              items={[
                { value: "monitor", label: "Monitor" },
                { value: "evaluate", label: "Evaluate" },
                { value: "improve", label: "Improve" },
              ]}
            />
          </div>
          <div className="space-y-5 p-5">
            {tab === "monitor" ? (
              <>
                <div className="grid gap-3 sm:grid-cols-3">
                  <StatTile label="Disaster fund share" value="4.6" unit="% of regular income" status="below" hint="Rule: at least 5%" />
                  <StatTile label="70% fund spent" value="38" unit="%" delta={{ text: "12 pts vs 2024", direction: "down", good: false }} />
                  <StatTile label="Unspent, 2025" value="₱18.2M" hint="Goes to the special trust fund" />
                </div>
                <Card>
                  <ComplianceRow
                    rule="At least 5% of estimated regular revenue"
                    detail="Proposed ₱23.0M is 4.6% of ₱500.0M."
                    status="below"
                    nextStep="Add ₱2.0M to reach the 5% floor."
                    citation="RA 10121, Sec. 21"
                  />
                  <ComplianceRow
                    rule="30% Quick Response Fund"
                    detail="QRF is 30.0% of the disaster fund."
                    status="pass"
                    citation="RA 10121, Sec. 21; NDRRMC-DBM-DILG JMC 2013-1"
                  />
                  <ComplianceRow
                    rule="Use of the 70% fund"
                    detail="Only 38% was spent last year."
                    status="near"
                    nextStep="Prepare the mitigation procurement plan in Q1."
                    citation="RA 10121, Sec. 21 (unexpended balance to special trust fund)"
                  />
                </Card>
                <Card>
                  <TrendChart
                    data={[2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025].map((y, i) => ({
                      year: y,
                      appropriated: 15e6 + i * 1.2e6,
                      spent: (15e6 + i * 1.2e6) * [0.4, 0.5, 0.7, 0.55, 0.45, 0.5, 0.5, 0.38][i],
                    }))}
                  />
                  <SourceCaption sources={[{ label: "BLGF LDRRMF and ARI, 2018–2025" }]} />
                </Card>
              </>
            ) : null}

            {tab === "evaluate" ? (
              <>
                <Tabs
                  size="sm"
                  ariaLabel="Evaluate sections"
                  value={evalTab}
                  onChange={setEvalTab}
                  items={[
                    { value: "hazard", label: "Hazard" },
                    { value: "exposure", label: "Exposure" },
                    { value: "vulnerability", label: "Vulnerability" },
                    { value: "gap", label: "Risk vs spending" },
                    { value: "evidence", label: "Evidence" },
                  ]}
                />
                {evalTab === "vulnerability" ? (
                  <div className="grid gap-5 lg:grid-cols-2">
                    <Card>
                      <RadarChart
                        axes={["Poverty", "Age dependency", "Disability", "Poor walls", "Poor roofs"]}
                        series={[
                          { label: "This LGU", values: [2, 4, 3, 2, 5], color: "var(--series-lgu)" },
                          { label: "Region average", values: [3, 3, 3, 3, 3], color: "var(--series-region)", dashed: true },
                          { label: "National average", values: [3, 3, 2.8, 3.2, 3.1], color: "var(--series-national)", dashed: true },
                        ]}
                      />
                    </Card>
                    <Card>
                      <IndicatorTable
                        caption="Sensitivity indicators"
                        rows={[
                          { indicator: "Poverty incidence", raw: "16.1%", score: 2, quintile: 2, year: "2021" },
                          { indicator: "Age dependency ratio", raw: "62.9", score: 4, quintile: 4, year: "2020" },
                          { indicator: "Poor roofs", raw: "24.5%", score: 5, quintile: 5, year: "2020" },
                        ]}
                      />
                      <SourceCaption sources={[{ label: "PSA 2021 SAE; PSA 2020 CPH via HDX", license: "CC BY" }]} />
                    </Card>
                  </div>
                ) : null}
                {evalTab === "gap" ? (
                  <Card>
                    <RankedBarList
                      max={100}
                      selectedId="a"
                      format={(v) => `${v.toFixed(0)}`}
                      rows={[
                        { id: "b", label: "Sample City B", value: 72, scale: 5 },
                        { id: "a", label: "Sample City A", value: 55, scale: 4 },
                        { id: "c", label: "Sample City C", value: 31, scale: 3 },
                      ]}
                    />
                    <ExploratoryNote />
                  </Card>
                ) : null}
                {evalTab === "evidence" ? (
                  <EvidenceCard
                    type="Drainage works"
                    effectPct={-18}
                    ciLow={-31}
                    ciHigh={-4}
                    towns={64}
                    preTrendOk
                    points={[
                      { t: -3, est: 0.02, lo: -0.1, hi: 0.12 },
                      { t: -2, est: -0.01, lo: -0.12, hi: 0.1 },
                      { t: -1, est: 0, lo: 0, hi: 0 },
                      { t: 0, est: -0.12, lo: -0.25, hi: 0.01 },
                      { t: 1, est: -0.2, lo: -0.34, hi: -0.06 },
                      { t: 2, est: -0.18, lo: -0.35, hi: -0.01 },
                    ]}
                    limits={[
                      "Projects go to flood-prone towns, so treated towns differ from others.",
                      "Works upstream can protect towns downstream.",
                      "Counts reflect DSWD response, not physical damage.",
                    ]}
                  />
                ) : null}
                {evalTab === "hazard" || evalTab === "exposure" ? (
                  <EmptyState title="Sample view" body="Hazard and exposure use the same Card, RankedBarList and IndicatorTable patterns." />
                ) : null}
              </>
            ) : null}

            {tab === "improve" ? (
              <>
                <Card>
                  <SectionHeader title="Recommended allocation" description="Rule-based template; adjust to your local DRRM plan." />
                  <AllocationBar
                    total={25e6}
                    parts={[
                      { label: "Prevention and mitigation", amount: 7.875e6, color: "#a8bf5c" },
                      { label: "Preparedness", amount: 6.125e6, color: "#f2b635" },
                      { label: "Rehabilitation and recovery", amount: 3.5e6, color: "#ece2ce" },
                      { label: "Quick Response Fund (30%)", amount: 7.5e6, color: "#6e7a4a", note: "Fixed by law" },
                    ]}
                  />
                </Card>
                <div className="grid gap-3 lg:grid-cols-2">
                  <InterventionCard type="Drainage (new)" hazard="flood" costP25={4.9e6} costMedian={9.7e6} costP75={28.5e6} projects={679} fit="fits" verdict="reduction" />
                  <InterventionCard type="Revetment" hazard="flood and storm surge" costP25={47.7e6} costMedian={60.3e6} costP75={93.3e6} projects={747} fit="national" verdict="insufficient" />
                </div>
                <ol className="space-y-2">
                  <ActionItem priority={1} action="Raise the disaster fund to 5% of estimated regular revenue." why="The proposal is ₱2.0M short of the legal floor." citation="RA 10121, Sec. 21" />
                  <ActionItem priority={2} action="Schedule mitigation procurement in Q1." why="Last year only 38% of the 70% fund was spent." />
                </ol>
                <div className="flex gap-2">
                  <Button variant="primary">Open advisory report</Button>
                  <Button>Download CSV</Button>
                </div>
              </>
            ) : null}
          </div>
        </Panel>
      </section>

      <section className="space-y-4">
        <SectionHeader
          title="Interactive controls (shadcn/ui)"
          description="Radix-based select, slider, tooltip, dialog and sheet, themed with our tokens and Solar icons."
        />
        <Panel className="grid gap-6 p-5 md:grid-cols-3">
          <LabeledSelect
            label="Map indicator"
            value={indicator}
            onChange={setIndicator}
            options={[
              { value: "risk", label: "Risk (H × E × V)" },
              { value: "vulnerability", label: "Vulnerability" },
              { value: "ldrrmf_share", label: "LDRRMF share of income" },
            ]}
          />
          <YearSlider value={year} min={2018} max={2025} onChange={setYear} />
          <div className="flex flex-col gap-2">
            <span className="inline-flex items-center gap-1 text-2xs font-semibold uppercase tracking-wider text-text-muted">
              Utilization rate
              <InfoTooltip label="utilization rate">
                Share of the year&apos;s LDRRMF that was spent or obligated. Unspent balances go to the Special Trust Fund (RA 10121, Sec. 21).
              </InfoTooltip>
            </span>
            <div className="flex flex-wrap gap-2">
              <MethodDialog
                title="How the risk score is computed"
                description="Exploratory indicator for planning, not a ruling."
                trigger={<Button size="sm">How is this computed?</Button>}
              >
                <p>Risk = ∛(Hazard × Exposure × Vulnerability), each scored 1–5 by national quintile.</p>
                <p className="text-text-muted">Sources: NOAH hazard maps (ODbL), Meta population (CC BY 4.0), PSA 2021 small-area poverty estimates.</p>
              </MethodDialog>
              <Button size="sm" variant="ghost" onClick={() => setSheetOpen(true)}>
                Open LGU sheet
              </Button>
            </div>
          </div>
        </Panel>
        <DetailSheet open={sheetOpen} onOpenChange={setSheetOpen} title="Sample City A" description="NCR · PSGC 1380700000 · sample data">
          <ComplianceRow rule="At least 5% of estimated regular revenue" detail="Proposed ₱23.0M is 4.6% of ₱500.0M." status="below" nextStep="Add ₱2.0M." citation="RA 10121, Sec. 21" />
        </DetailSheet>
      </section>

      <section className="theme-paper rounded-[var(--radius-lg)] bg-bg p-8 text-text">
        <SectionHeader title="Paper theme (advisory report)" description="Same components, flat (no glass), prints on one page." />
        <Card>
          <ComplianceRow rule="At least 5% of estimated regular revenue" detail="Proposed ₱23.0M is 4.6% of ₱500.0M." status="below" nextStep="Add ₱2.0M." citation="RA 10121, Sec. 21" />
        </Card>
        <div className="mt-4 grid grid-cols-5 gap-1">
          {[1, 2, 3, 4, 5].map((c) => (
            <div key={c} className="h-6 rounded-sm" style={{ background: SCALE_COLORS[c as 1] }} />
          ))}
        </div>
      </section>

      <section>
        <SectionHeader title="Loading" />
        <div className="space-y-2">
          <Skeleton className="h-6 w-1/3" />
          <Skeleton className="h-24 w-full" />
        </div>
      </section>
    </main>
  );
}
