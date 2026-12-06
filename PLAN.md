# AGAPe: LGU disaster budget decision support. Design and build plan (v4)

ICARE 2026 Policy Hackathon, theme "Debugging the Bureaucracy". Users: LGU Budget Offices and Local DRRM Offices (LDRRMOs). Stack: Next.js 16.5 frontend and FastAPI backend, in one repo. One developer. Deadline **Dec 7, 2026, 2:00 PM PHT**.

There are two deliverables:
1. **Policy Decision Support System (DSS).** A working prototype that helps administrators **monitor, evaluate and improve** how LGUs budget for disaster risk.
2. **Policy Recommendation Write-up.** A policy brief in the root README, covering the 9 required sections.

**v4 (Dec 7, 1:40 AM).** This version describes the app as built (P0–P5 done, about 56 local commits on main, none pushed). It replaces the v3 plan wherever they differ. New sections: §9 known limitations and §10 suggested improvements. Assumptions are marked **[A#]** and indexed in §11.

---

## 0. Summary

- **Name.** The project is called AGAPe, with that exact casing. The subtitle is "LGU disaster budget decision support". No acronym expansion or tagline has been adopted.
- **Unit of analysis: cities and municipalities only.** Provinces are excluded, by the user's decision. BLGF LDRRMF (2018–2025) and ARI (2009–2025) join on normalized province + LGU name, then to PSGC through one crosswalk.
- **The 5% base is same-year actual Annual Regular Income (ARI).**
  - This is the legal definition of regular-source income in the RA 11964 IRR: realized, cash-basis regular revenue including the NTA, taken from the SRE submitted to BLGF.
  - The only gap with RA 10121 is that the law uses income *estimated* at budget time.
  - A sensitivity check confirmed same-year ARI is the right base (§9).
- **The governance gap the data shows (2025, cities and municipalities):**
  - **Budgets sit at the floor.** 1,125 of 1,634 LGUs (68.8%) are "at the floor", meaning within 4.75–5.25% of ARI. The median share is 4.98%.
  - **Splits are mechanical.** 83% use an exact 70/30 split.
  - **Money is unspent.** ₱21–28B a year has gone unspent since 2022.
  - **Spending can't be traced.** BLGF reports only the 70% and 30% totals, not what was bought.
- **Impact evidence (stacked difference-in-differences, DPWH flood works × DSWD DROMIC via sakuna).** All 8 intervention types show "no clear change". Pooled estimate: −14.4% [−33.7, +10.6], n = 386, pre-trend p = 0.40.
- **Framing.** Every output is advisory with legal citations, never a legal ruling. Findings are systemic and exploratory, with no accusations against any LGU, person or contractor.

---

## 1. Data audit (unchanged from v3, except where §9 updates a figure)

### 1.1 Starter datasets

| Dataset | Finest level | Years | Size | Join key | Role |
|---|---|---|---|---|---|
| BLGF **LDRRMF** | City / Muni / Province | 2018–2025 | 13,150 rows (~1,716 LGUs/yr) | REGION + PROVINCE + LGU NAME. `LGU CODE` holds junk ("Province"). 2021 lacks `LGU TYPE`. | 70% fund and QRF: appropriation and expenditure. **Core.** |
| BLGF **ARI** | City / Muni / Province | 2009–2025 | 29,107 | same name keys | Annual Regular Income = RA 10121 base; dependency ratios; **INCOME CLASS only 2009–2022**. **Core.** |
| BLGF **SRE** | City / Muni / Province | 1992–2025 | 57,826 | same | Income/expenditure totals; column layout shifts across years. Optional context. |
| BLGF SEF, ENR | LGU | 2009–2025 / 2018–2023 | | same | Not used. |
| BetterGov **DPWH contracts** | Point (lat/lon) + province | 2016–2026 | 248,220 (35,966 Flood Control & Drainage, ₱1.73T) | `contract_id`, `province_norm`; flood-contract coords valid for 100% in 2018–2022, ~90% in 2023–2025, ~50% in 2016–2017 | Unit costs, location, completion date (treatment timing). **Core.** |
| BetterGov **Flood Control** | Municipality name + province | 2018–2025 (mostly 2022–2024) | 9,855 | `contract_id` joins **100%** to DPWH. Own coords invalid (e.g. lat 84), use DPWH coords. | Clean intervention type (`typeof_work`). **Core.** |
| BetterGov **Open Budget (GAA)** | Region | 2020–2026 | 4.5M line items; agency×region panel | `region` | National context: NDRRM Fund, DPWH flood appropriations by region. Optional. |
| PSA **Poverty** incidence / magnitude | Province, HUC, NCR district | 2018, 2021, 2023 | ~150 geos/yr | name | Superseded for scoring by PSA municipal SAE 2021 (§2.4). Context only. |
| PSA **Health** (vital/mortality, workers, facilities) | Region (some national) | 1992–2023 | | region | Context only; too coarse for LGU scoring. |
| PSA Environment / Education / Crops | Region / national | | | | Not used. |

"ARI" here is BLGF Annual Regular Income, not a PSA health series.

### 1.2 Joins

- **LDRRMF ↔ ARI (LGU):** uppercase, strip non-alphanumerics on PROVINCE + LGU NAME → 96–100% match per year; small manual alias table for the rest ("City of X" vs "X City", Ñ, renamed LGUs).
- **BLGF → PSGC:** `lgu_crosswalk` against boundary names (exact → fuzzy within province → manual) **[A2]**.
- **DPWH → municipality:** point-in-polygon (geopandas `sjoin`); no-coords contracts fall back to province.
- **Poverty → municipality:** PSA SAE 2021 on 6-digit PSGC (100% for 1,598 LGUs); 36 cities (HUCs, Pateros, Isabela City, Cotabato City) use the PSA official 2021 city estimate. **Health → region** only.
- **Census 2020 tables → municipality:** old 9-digit code `PH`+RRPPMMBBB; boundary pcode = `PH`+RR+`0`+PP+MM (Manila = PH1303901, set by hand). BLGF fiscal indicators join by name at 99.3%.
- **Income class:** blank from 2023. Peer group = **LGU type × ARI quintile**; 2020/2022 income class as fallback **[A3]**.

### 1.3 Data-quality notes

- ARI `source_units` says "PHP_million" but values are pesos **[A4]**.
- The law's base is *estimated* revenue; data has *actual* ARI. 2022's ARI jump (Mandanas NTA increase) distorts prior-year proxies in 2023. The tool pre-fills a projection but lets users enter their own estimate **[A5]**.
- LDRRMF 2021 has no LGU TYPE; inferred from ARI.

---

## 2. DSS as built: monitor, evaluate, improve

### 2.1 Screens and flow

1. **Map (home, `/`).**
   - **Basemap:** MapLibre via react-map-gl, with the OpenFreeMap positron basemap (credit OSM and OpenMapTiles) and a 2.5 MB TopoJSON of cities and municipalities.
   - **Layout:** a search combobox, a metric selector with an info tooltip, a fiscal-year slider (2018–2025) and a legend with counts per class and the data source.
   - **URL:** the selected `lgu`, `metric` and `year` are kept in the URL. Metrics that cover NCR only fly the map to Metro Manila.
   - **Design:** desktop-first, with a right-docked panel and a simple bottom sheet on mobile.
2. **LGU side panel.**
   - **Header:** name, province, type, income class and population. Badges for risk, hazard, exposure and vulnerability. Peer group (used for the Monitor comparisons). The gap score is no longer shown (§9 item 16).
   - **Tabs:** Monitor, Evaluate and Improve.
   - **Year:** the Monitor tab follows the map's year slider. Moving the slider keeps the panel open and the active tab selected.
   - **Missing years:** if BLGF has no data for that year, the panel says which years it does cover.
3. **Printable advisory (`/lgu/[psgc]/plan`).**
   - Paper theme, one page, opened from the Improve tab.
   - Verified on A4 and Letter in Chrome and Edge.
4. **Design system (`/design`).**
   - Palette: White Chalk, Radiant Dawn, Sneezeweeds, Tobiko Orange, Kyuri Green and Blind Forest. Light mode is the default.
   - Glass styling only on floating map surfaces, and pill tabs.
   - Fonts: Public Sans and IBM Plex Mono. Icons: Solar linear set, CC BY 4.0.
   - shadcn components are used for the combobox, dialog, sheet, tooltip, select and slider.

### 2.2 Map metrics

Each class runs from 1 = least concern to 5 = most concern. The API says, for each metric, whether a low value is the concern, and gives each class's minimum and maximum.

| Metric | Classes | Coverage |
|---|---|---|
| 5% floor check | above (> 5.25%) = 1 · at the floor (4.75–5.25%) = 3 · below (< 4.75%) = 5 | all, 2018–2025 |
| Disaster-fund share (LDRRMF ÷ same-year ARI) | **fixed bands:** > 6% = 1 · 5.25–6% = 2 · 4.75–5.25% = 3 · 4–4.75% = 4 · < 4% = 5. Edges are set in `pipeline/config.py`. 2025 counts: 123 / 143 / 1,125 / 192 / 45, with 6 not assessed | all, 2018–2025 |
| 70% fund spent | quintiles, low value = concern; the legend shows % ranges and concern wording | all, 2018–2025 |
| Unspent LDRRMF | quintiles | all, 2018–2025 |
| Vulnerability | national quintiles of the sensitivity and adaptive-capacity index | all |
| Hazard, exposure, risk | fixed cut-offs and ∛(H × E × V) | NCR pilot (17 LGUs) |

### 2.3 MONITOR (`GET /lgus/{psgc}/monitor?year=`)

The cards show regular income (ARI), LDRRMF and its share, unspent LDRRMF and 70% fund spent, all for the selected year.

| Check | Rule | Status |
|---|---|---|
| M1, at least 5% of regular revenue | LDRRMF ÷ same-year ARI (RA 10121 Sec. 21; ARI per RA 11964 IRR) | above / at the floor (4.75–5.25%, `AT_FLOOR_BAND_PP = 0.25`) / below, with the peso gap to 5% |
| M2, 30% Quick Response Fund | QRF = 30% of LDRRMF (NDRRMC-DBM-DILG JMC 2013-1) | meets rule / check |
| M3, use of the 70% fund | spent ÷ appropriated in the year | meets rule / needs attention. **Exact ₱0 against a positive appropriation shows "for review"** with a reporting-gap note |
| M4, idle funds | 70% fund under half spent in any of the 3 years up to the selected year; the years are named | meets rule / needs attention / for review (₱0 years) |
| M5, budgeting at the floor | within 0.25 points of 5% for 3 or more straight years, ending at the selected year | for review, with the note "size the fund to local risk" |

The two trend charts (2018–2025) shade the selected year.

### 2.4 EVALUATE (`GET /lgus/{psgc}/evaluate`, `/lgus/{psgc}/impacts`)

Sub-tabs: Hazard / Exposure / Vulnerability / Evidence. The method is in `backend/data/reference/VULNERABILITY_METHOD.md`.

- **Vulnerability V (all LGUs).** Sensitivity is the mean of national quintiles for poverty (PSA SAE 2021), age dependency, household size, walking difficulty, poor walls and poor roofs. Adaptive capacity is the mean for improved sanitation, improved water, ARI per person and own-source revenue share. `V_raw = (S + (6 − AC)) / 2`, then a national quintile. A within-region class is also stored.
- **Hazard H and exposure E (NCR).**
  - Hazard is the share of land in medium + high NOAH 100-year flood zones.
  - Exposure is the share of Meta 30 m population living in those zones.
  - Both use fixed cut-offs at 10, 20, 35 and 50%.
- **Risk R (NCR)** = round(∛(H × E × V)).
- **Gap score:** dropped from the UI (Dec 7); see §9 item 16. The computation and the API fields are kept, so it can be restored.
- **Evidence sub-tab.** One card per intervention type, giving the effect, confidence interval, n and pre-trend p, plus an event-study chart and limits. The LGU view shows that LGU's own affected families by year, with project completions marked, labeled descriptive, followed by its completed DPWH flood-control projects by year.

### 2.5 IMPROVE (`POST /advise`) and advisory

**Inputs** (kept in the URL; checked when the user presses **Check plan**):
- fiscal year (default 2027)
- estimated regular revenue (optional)
- proposed LDRRMF and QRF
- unexpended trust-fund balance
- hazard focus

**Revenue projection, used when the revenue field is blank (`project_revenue`):**
- **Base:** the latest actual ARI. ARI = 0 counts as missing.
- **Growth rate:** the average of the last 3 year-on-year changes, clamped to between −10% and +25% a year.
- **Formula:** latest ARI × (1 + growth)^years ahead.
- **Label:** shown as a projection. Example, Makati FY 2027: ₱18.56B × 1.0715² = ₱21.32B, so the floor is ₱1.07B.

**Recommended allocation:**
- **Total:** the larger of the proposed amount and 5% of the estimate.
- **QRF:** 30% of the recommended total.
- **70% fund:** split by rule table A7, not a formula. Rehabilitation and recovery is fixed at 20%; the row and column set prevention/mitigation vs preparedness (shares of the 70% fund):

  | Row: hazard band | Vulnerability 1-3 | Vulnerability 4-5 |
  |---|---|---|
  | Low (class 1-2) | 30 / 50 / 20 | 25 / 55 / 20 |
  | Medium (class 3) | 40 / 40 / 20 | 35 / 45 / 20 |
  | High (class 4-5) | 50 / 30 / 20 | 45 / 35 / 20 |

  - **Row:** the worst hazard in the plan. Metro Manila flood uses the exposure class (residents in medium or high 100-year flood zones); other hazards and LGUs use the hazard class (share of land in medium or high NOAH zones). Classes: <10 / 10-20 / 20-35 / 35-50 / >50% → 1-5. No map for the plan's hazards → medium row.
  - **Column:** vulnerability class; for NCR, `vulnerability_class_within_region` (every NCR LGU is class 1 nationally).
  - **Hazards:** pre-ticked when their class is 2 or more (flood if none); the user can change them. The response's `risk_basis` gives the readings, the rule cell and a reason sentence, shown in Learn and in section 3 of the advisory.
  - **Peso total:** risk never scales it; the recommended LDRRMF stays the higher of the proposal and the 5% floor.
- **QRF note:** if the proposal is below the floor and its QRF is exactly 30%, a note says to raise the QRF along with the total.

**Actions.** The backend pads them to 3–5. Every action has a citation, including the intervention action (JMC 2013-1, eligible uses). When the hazard band is high and no intervention fits the mitigation budget, an action states the driving hazard fact and says to request co-financing from the province, DPWH or the NDRRM Fund.

**Interventions.**
- **Cost ranges:** from DPWH "Flood Control & Drainage" contracts awarded 2018–2025, in 2025 prices (PSA construction materials wholesale price index, NCR; nominal kept in `/interventions`) **[A24]**.
- **Fit labels:** fits LDRRMF / needs co-financing / national-scale.
- **Peer context:** counts of similar projects in peer LGUs over the last 5 years.
- **Evidence chip:** each intervention shows one.
- **Ranking:** fit first (fits LDRRMF, then co-financing, then national-scale), then this LGU's worst hazard class among the hazards the option addresses (highest first), then median cost. Each option carries that hazard's fact, shown as a "Here:" line on the Learn card and under the option in section 4 of the advisory. Shares between 0 and 1% read "under 1%".
- **Non-structural options:** listed with citations but no peso costs **[A8]**. Rule-based priorities **[A8b]** (`app/domain/priorities.py`): items whose trigger fires are marked Priority, listed first and given the reason; the rest stay eligible.
  - **Early warning system:** driving hazard class 3 or more, and vulnerability class 4-5 or adaptive capacity class 1-2 nationally.
  - **Evacuation centres and relief goods:** top national quintile for homes with light roofs or walls, mobility difficulty or poverty incidence; else sensitivity class 4-5 nationally; else flood exposure (residents in zones) class 4 or more.
  - **Contingency plans and drills; BDRRMC and responder training:** vulnerability class 4-5 or adaptive capacity class 1-2 nationally.
  - **Local hazard and risk mapping:** a ticked hazard with no NOAH map for the LGU, or no count of people in hazard zones.
  - **Risk transfer:** driving hazard class 4 or more and own-source revenue share in the bottom two national quintiles.

**Policy constants** (5%, 30%, the at-the-floor band, the share bands and the citations) are served from `GET /policy`, so the frontend has no hard-coded copies.

### 2.6 Backend structure and endpoints

- **Layers.**
  - `core/policy`: thresholds imported from `pipeline/config`.
  - `services/repository` and `data_store`: indexed lookups. Errors map to 404 (not found) and 503 (data not loaded).
  - `domain/`: monitor, evaluate, map_metrics, advise, floor, formatting, sources.
  - `api/routes`: lgus, map, advise, reference, evidence.
- **Pipeline.** `python -m pipeline.run` writes to `backend/data/processed`, which is gitignored. Evidence downloads sakuna into `backend/data/reference`.

| Method | Path | Returns |
|---|---|---|
| GET | `/health` | ok |
| GET | `/lgus?q=` | search: name, province or PSGC, ranked |
| GET | `/lgus/{psgc}` | header and class badges |
| GET | `/lgus/{psgc}/monitor?year=` | cards, checks M1–M5, history |
| GET | `/lgus/{psgc}/evaluate` | hazard, exposure, vulnerability, peer group, projects by year (gap fields kept, not shown) |
| GET | `/lgus/{psgc}/impacts` | affected families by year and project completions |
| POST | `/advise` | checks with citations, allocation, interventions, actions |
| GET | `/map/metrics`, `/map/metrics/{metric}?year=` | metric list; value, class 1–5, class min/max, class counts, direction |
| GET | `/map/boundaries` | TopoJSON |
| GET | `/interventions`, `/evidence` | cost table; impact estimates and event studies |
| GET | `/benchmarks`, `/methodology`, `/policy` | peer, province, region and national benchmarks; method text; constants and citations |

---

## 3. Impact evidence (as built)

### 3.1 Sources

| Source | Content | Level / years | Link | License | Role |
|---|---|---|---|---|---|
| **sakuna** (DSWD DROMIC, cleaned) | Affected families/persons, displaced, damaged houses, assistance cost per event × town | City/muni, PSGC-coded; 2017–2026 | https://github.com/OrcaDS/sakuna | Data CC BY 4.0, code MIT. Credit "DSWD DROMIC situation reports, cleaned by sakuna"; not an official DSWD product | **Primary outcome** |
| BetterGov DPWH + Flood Control (starter) | Treatment: project type, completion date, location | Point | starter repo | per repo | Treatment |
| PSA City/Municipal Small Area Poverty Estimates 2021 + official 2021 city estimates | Poverty incidence (population) | City/muni | https://psa.gov.ph/statistics/poverty | PSA public statistics, cite PSA | Vulnerability |
| PSA 2020 Census tables via HDX | Sensitivity/AC indicators, population | City/muni | https://data.humdata.org (OCHA Philippines) | CC BY | Vulnerability; denominator |

Not used: EM-DAT (registration-gated), DesInventar (incomplete PH coverage), NDRRMC sitreps (PDF scraping), IBTrACS, HDX typhoon impact 2014–2020. No open LGU-level casualty data, so casualties are not an outcome **[A11]**.

### 3.2 Method (`backend/pipeline/evidence.py`, numpy only)

- **Outcome:** log(1 + affected families) per town and year, from sakuna (DSWD DROMIC, CC BY 4.0), 2017–2025. A town missing from the reports counts as 0 **[A12]**. The 2024 NIR codes are matched by province + name.
- **Treatment:** the first completed DPWH "Flood Control & Drainage" contract in the town, 2016–2025, typed by a regex on the description. The 2022–25 Flood Control file is too short for this.
- **Stacked DiD:** treated cohort vs same-province towns not yet treated. Window −3 to +2 years. Unit and province-year fixed effects via alternating projections. Standard errors clustered by province (CR1). Event study with a pre-trend test.
- **Verdict:** "reduction found", "no clear change", or "not enough data". Not enough data means fewer than 30 treated towns, or pre-trend p < 0.05.
- **Results:** all 8 types show no clear change. Pooled: −14.4% [−33.7, +10.6], n = 386, pre-trend p = 0.40. Flood mitigation structure: −16.7% [−34.4, +5.9].
- **Outputs:** `impact_estimates.parquet` (8 rows) and `lgu_impacts.parquet` (14,706 rows).

### 3.3 Limits (shown on evidence cards and in the README)

- **Selection:** projects go to flood-prone towns.
- **Spillovers:** works can protect neighbouring towns.
- **Storm-year noise:** results vary with how strong each year's storms were.
- **Response-based counts:** DROMIC counts reflect the relief response.
- **Short follow-up:** at most 2 years after completion.
- **Overlapping controls:** controls for one type may include towns treated with another type.
- **National funding:** these are national works, not LGU-funded ones.
- **Not an audit:** results describe average types, never a specific project, LGU or contractor.

---

## 4. Hazard data (received for NCR only)

- **Boundaries:** HDX COD-AB Philippines (OCHA, from PSA/NAMRIA), ADM3, simplified to TopoJSON; CC BY-IGO. Matched by province + name first (Maguindanao codes differ) **[A14]**.
- **Flood, landslide, storm surge:** UPRI Project NOAH (flood 5/25/100-yr field `Var` 1–3, landslide `LH`, storm surge SSA1–4 `HAZ`), Metro Manila only. Outputs `hazard_by_lgu_ncr.csv`, `exposure_ncr.csv`. NOAH data is **ODbL**, so derived hazard tables are published under ODbL; code stays MIT.
- **Population:** Meta High Resolution Population Density Maps 2020 (general, elderly 60+, under 5), 30 m, HDX, CC BY. NCR total +3% vs PSA; shares unaffected **[A15]**.
- **Processing:** `gpd.overlay(adm3, hazard, "intersection")` in EPSG:32651 → class area / LGU area → pivot.
- **Rules (HACKATHON_GUIDE §4.1):** cite external sources in the README **and on every chart that uses them**; **notify the Organizing Committee with the links**.

---

## 5. Build status and remaining plan

### 5.1 Architecture

- **Repo.** One repo.
  - `frontend/`: Next.js 16.5, React 19, Tailwind 4, SWR, MapLibre.
  - `backend/`: FastAPI and the pipeline. Uses the root `.venv`, Python 3.15.
  - Root: README.md and LICENSE.md. The code is MIT. Derived NOAH tables are under ODbL. The Solar icons are CC BY 4.0.
- **Data.** `backend/data/` and `hazard/` are gitignored. Deploy must either run the pipeline or upload `backend/data/processed` and `reference`. The API imports `backend/pipeline/config`, so that folder must ship.
- **Deploy target (planned).** Vercel for the frontend. Render or Hugging Face Spaces (Docker) for the API, which needs a warm-up before the demo **[A16]**.
- **Public repo name.** Suggested: `icare2026-ikeya-agape`. Not created yet.

### 5.2 Phases

| Phase | Status | Commits (main, local) |
|---|---|---|
| Design system, data (hazard, exposure, vulnerability) | ✓ done | earlier |
| P0 setup | ✓ Dec 6, about 3:50 PM | |
| P1 data pipeline | ✓ 6:15 PM | |
| P2 backend API | ✓ 9:35 PM | `4a8ec0a..ccc4311` |
| P3 frontend core (map, panel, Monitor/Evaluate) | ✓ about 10:15 PM | `3564206..5ec6f1c` |
| P4 Improve + advisory | ✓ 10:55 PM | `54597e2..95179d0` |
| P5 impact evidence | ✓ 11:15 PM | `a792144..4ecbf40` |
| Follow-up fixes (income base, at the floor, /policy, QRF, AGAPe, year sync, labels, share bands, ₱0 for review, gap score removed) | ✓ Dec 6 11:30 PM – Dec 7 1:30 AM | `726105d` … `19419ac` |
| **README §5 Methodology + §6 Insights + limitations merge** | to do | |
| **P6 deploy** + email the Organizing Committee the source links | to do | |
| **P7 policy brief + 5-minute video** (unlisted YouTube) | to do | |
| **P8 QA**: source on every chart, ethics wording, links, fix commit trailers, **push** | to do | final commit by 1:30 PM, nothing after 2:00 PM |

**Suggested timing for what's left (PHT, Dec 7):**

| Time | Work |
|---|---|
| until 3:00 AM | README §5 and §6 |
| 3:00–6:30 AM | sleep |
| 6:30–8:00 AM | P6 deploy |
| 8:00–11:30 AM | P7 brief and video |
| 11:30 AM–1:30 PM | P8 QA and push |

### 5.3 Cut list (in order)

1. Risk-formula fixes (§9 items 10–15). Document them instead.
2. Backlog improvements (§10).
3. Event-study chart polish.
4. `/brief` page.

Never cut: the Monitor checks with citations, the map, the README brief, LICENSE, the video, and the push.

---

## 6. Policy brief outline (README)

- **Working title:** *Debugging the LDRRMF: from floor-level compliance to risk-based, traceable disaster budgets.*
- **6.1 Governance gap:**
  - LGUs budget at the floor: 68.8% are within 4.75–5.25% in 2025, and the median is 4.98%.
  - Splits are mechanical: 83% exact 70/30.
  - ₱21–28B a year goes unspent.
  - Spending can't be traced.
  - Local DRRM budgets and national flood works are planned separately.
- **6.2 Data and methodology:** §1–3 plus the sensitivity check, ARI per RA 11964 IRR, and limitations (§9).
- **6.3 Key insights (charts, each with its source):**
  1. Share of ARI clustered at 5%, shown with the fixed bands.
  2. Appropriated vs spent, 2018–2025.
  3. Vulnerability vs spending effort (descriptive, unnamed).
  4. DPWH cost ranges vs LDRRMF.
  5. Impact estimates with confidence intervals ("no clear change", with what that does and doesn't mean).

### 6.4 Recommendations, feasibility and implementation

| # | Recommendation | Lead office | Legal basis / instrument | Capacity & cost | Steps |
|---|---|---|---|---|---|
| R1 | Publish LDRRMF use by thematic area and item, PSGC-coded, alongside BLGF totals | DILG + OCD, with BLGF | RA 10121 Sec. 21; COA Circular 2012-002; DILG Full Disclosure Policy **[A17: verify issuance no.]** | Low: extends existing reports; template change | Draft template (3 mo) → pilot one region (6 mo) → nationwide in next budget cycle |
| R2 | Use risk-based allocation at budget preparation (DSS in the Local Budget Call) | Local Budget Office + LDRRMO; DBM issues guidance | DBM Local Budget Memorandum; NDRRMC-DBM-DILG JMC 2013-1 | Low: free web tool, 1-day training | Train LBO/LDRRMO in pilot province → include in next Local Budget Call |
| R3 | Utilization early warning: flag LGUs below 50% 70%-fund use by Q3 for technical assistance | OCD regional offices + DILG field offices | RA 10121 (OCD/NDRRMC mandate) | Low: quarterly data pull | Quarterly flag list → TA visits → track next-year utilization |
| R4 | Joint LGU–DPWH project pipeline: LDRRMF for drainage, maintenance and non-structural; co-finance large works | LDRRMO + DPWH District Engineering Office | RA 10121; Local DRRM Plan; DPWH planning | Medium: coordination | Share LGU hazard/gap profile in DPWH planning → co-financing MOA |
| R5 | Require before/after outcome tracking for funded mitigation works | NDRRMC/OCD + DSWD (DROMIC) | RA 10121 monitoring functions | Medium: PSGC-coded DROMIC data publication | Publish DROMIC by PSGC → annual impact review by type |

Each recommendation is framed systemically; none names an LGU, official or contractor.

### 6.5 Mapping to the 9 README sections

| Section | Content |
|---|---|
| 1. Project Title and Overview | AGAPe + 3-line summary |
| 2. Team Members | team ikeya (fill in) |
| 3. Policy Overview | §6.1 + §6.4 |
| 4. Technology Stack | §5.1 |
| 5. Methodology | §6.2 + §9 limitations (partly written; Methodology body TODO) |
| 6. Insights and Analyses | §6.3 (TODO) |
| 7. Setup and Installation Guide | pipeline → API → web; deploy links |
| 8. Data Source(s) | starter + external sources with links and licenses |
| 9. Video Pitch Presentation Link | unlisted YouTube URL |

---

## 7. Legal basis to cite (verify wording before submission)

- **RA 10121** (Philippine DRRM Act of 2010), **Sec. 21**: LDRRMF ≥ 5% of estimated revenue from regular sources; 30% QRF; unexpended balance to a special trust fund, reverting to the general fund if unused after 5 years.
- **RA 11964 IRR**: definition of Annual Regular Income (realized regular revenue, cash basis, incl. NTA; from the SRE submitted to BLGF).
- **NDRRMC-DBM-DILG JMC No. 2013-1**: allocation and utilization of the LDRRMF.
- **COA Circular 2012-002**: accounting and reporting of the LDRRMF.
- **DBM Local Budget Memoranda** (annual budget call): https://www.dbm.gov.ph/

## 8. Ethics (ETHICAL_USE.md)

Systemic findings only; no contractor names in the UI; LGU names appear only in the self-assessment view and in maps of public data, with rankings labeled exploratory; every chart with external data shows source and license.

---

## 9. Known limitations

Each item is marked by where it currently stands:
- **(README)**: already in README §5.
- **(app)**: shown in the app.
- **(open)**: not yet documented or fixed.

### 9.1 Income base and money

1. **Actual income, not estimated income (README).** The 5% check uses same-year *actual* ARI. RA 10121 uses regular revenue *estimated* at budget time. ARI follows the RA 11964 IRR definition: realized, cash-basis regular income including the NTA and national tax shares, excluding one-off receipts, from the SRE.
   - The sensitivity check covered 12,072 LGU-years:

     | 5% base | Median LDRRMF share | Within ±0.05 points of 5% | Pass rate |
     |---|---|---|---|
     | Same-year ARI | 4.98% | 25% | 45% |
     | Prior-year ARI | 5.43% | 2.3% | 77% |
     | ARI two years earlier | 6.00% | 1.0% | 83% |

   - LGUs therefore anchor on same-year ARI, and lagged bases would inflate pass rates.
   - The checks are indicators, not legal findings.
2. **Nominal pesos: resolved (README, app).** Same-year ratios (5% floor, 70/30, use of the 70% fund) and the revenue projection stay nominal by design: inflation cancels in a same-year ratio, and LGUs budget in current pesos. Intervention cost ranges are restated to 2025 prices by award year with PSA's Construction Materials Wholesale Price Index (CMWPI) in NCR, All Items, 2018 = 100 (2025 average 122.1), nominal values kept. Medians rose 2–9%. The index is NCR-based and wholesale but applied nationally. It rose less than the general CPI over 2018–2025 (+22.1% vs +28.2%). The per-LGU project chart is labelled nominal.
3. **Simple revenue projection (README).** The default estimate is the 3-year average growth, clamped to between −10% and +25%. A projection of this kind misses actual ARI by a median of 11.2% one year ahead, and is within 10% only 46% of the time. The 2022 Mandanas jump (+34%) and the 2023 drop (−12.7%) sit inside the averaging window. Missing years are treated as consecutive.
4. **BLGF unit label (open).** The "In Php Million" label is wrong; the values are in pesos. A new data release needs a range check.
5. **Exact ₱0 spending (README, app).** 451 city or municipality-years across 271 LGUs report exactly ₱0 spent from the 70% fund against a positive appropriation. Example: Manila in 2024–25, while it spent ₱150–200M from the QRF.
   - The app shows these as "for review", with a reporting-gap note.
   - The benchmarks and the stored gap score still use the reported values.
6. **BLGF coverage gaps (README).** Some LGUs are missing years (for example, Tacloban only has 2022–2025). 27 LGU-years with ARI = 0 are treated as missing, which moved 18 LGUs to a different peer group.
7. **Cities and municipalities only (README).** Without provinces the headline numbers are lower than the audit: exact 70/30 split is 83% (vs 86%), and unspent funds are ₱21–28B a year (vs ₱27–35B).

### 9.2 Social data and the risk formula (open)

8. **Poverty data.** Poverty is PSA SAE 2021, and some values are assigned down from province or HUC level. The census is from 2020. Income class is blank from 2023, so the 2020 class is used.
9. **Hazard, exposure and risk cover NCR only (17 LGUs, pilot).** Elsewhere, the need score uses vulnerability.
10. **NCR vulnerability is constant.** All 17 NCR LGUs are vulnerability class 1 nationally: sensitivity is 1.16 against a national 3.0, and adaptive capacity is 4.24 against 3.0. So V doesn't affect the NCR ranking, risk only reaches classes 2–3, and the maximum ∛ value is about 2.9. A within-region class exists but isn't used or shown.
11. **The index misses NCR's main flood vulnerabilities.** It has no density or informal-settlement indicator, because there is no open per-LGU table for them.
12. **Hazard and exposure overlap.** They correlate at 0.94, because both use the same NOAH 100-year map, so flood extent is counted twice.
13. **Ordinal classes are multiplied.** The 1–5 classes are multiplied as if they were ratios. Fixed cut-offs and quintiles also create jumps between classes. INFORM uses continuous 0–10 scores instead.
14. **Flood only.** Storm surge and landslide are shown but not scored.
15. **Exposure uses night-time population.** It uses residential population from 2020, which predates the 2022 typhoons.
16. **Gap score dropped (app).** The risk-vs-spending gap score was removed from the app on Dec 7: NCR vulnerability is constant, ordinal classes were multiplied, and peer-relative rankings of named LGUs were judged too unreliable. The computation and the API fields are kept, so it can be restored.
17. **Unmatched boundaries.** 8 BARMM SGA boundary shapes have no matching LGU.
18. **CMCI not used.** Its scores are relative and self-reported.

### 9.3 Interventions and evidence

19. **National cost data (open).** Costs come from DPWH national contracts, not LGU-procured works. Non-structural options have no peso costs. The 70% thematic split comes from rule table A7 (hazard or exposure band × vulnerability), not a benchmark.
20. **Evidence limits (app).** Evidence carries the limits in §3.3, and every type shows "no clear change".
21. **"Other flood works" has no evidence row (open).** The evidence regex types and the cost-table types are separate lists.
22. **No y-axis scale on the event-study chart (open).**

### 9.4 Interface and operations (open)

23. **Map class widths.** The other quintile metrics (70% fund spent, unspent) also have narrow class widths.
24. **Layout.** "Fits the LDRRMF" wraps in the advisory table. The 2.5 MB boundary file makes the first paint slow.
25. **Browsers.** Printing is verified only in Chrome and Edge; Firefox and Safari are untested.
26. **Extra API call.** `/advise` doesn't run the 30% QRF check when no QRF is sent, so the frontend makes two calls.
27. **Deploy.** Data is gitignored, so deploy must ship `backend/data/processed` and `reference`, plus the `pipeline/` folder.
28. **Not pushed.** Nothing has been pushed. The 43 early commits have a mistyped `Claude-Session` link in their trailer; fix it before the first push if wanted.
29. **README sections.** README §5 Methodology and §6 Insights are still to be written.
30. **Organizing Committee.** It hasn't been notified of the external sources yet: NOAH, Meta, HDX COD-AB and census, PSA SAE, sakuna, OpenFreeMap/OSM, and the PSA CMWPI.

---

## 10. Suggested improvements (backlog, none built)

**Improve tab**
1. **"Use recommended amounts" button:** fills in the recommended LDRRMF total and the 30% QRF.
2. **Show how the projection was built:** for example "₱18.56B (2025) × 1.0715², ↑7.2%/yr", so users can judge it.
3. **Use the median of the last 3 growth rates instead of the mean:** more robust to one-off jumps like 2022.

**Map and panel**

4. **"Go to 2022" button:** in the no-data message, jumps the slider to the first year with data.
5. **Per-province band counts on the share map:** for example "Bulacan: 18 of 24 at the floor", to tell local from national floor budgeting.
6. **NCR vulnerability display:** "Vulnerability 1 nationally · X within Metro Manila", with a one-line explanation.
7. **Class labels from the API:** serve the remaining class labels from the API, as `/policy` already does for constants.

**Risk method**

8. **Continuous scores:** use continuous 0–10 scores (INFORM-style) and the within-region vulnerability for NCR.
9. **Separate exposure from hazard:** for example, exposed population per km² or the elderly and under-5 share.
10. **Score storm surge and landslide.**

**Evidence and data**

11. **One list of intervention types:** shared by evidence and costs, which adds "Other flood works".
12. **y-axis % scale** on the event-study chart.
13. **Range check on BLGF releases:** catches unit errors.
14. **BLGF SRE link** on the RA 11964 IRR citation.
15. **Exclude ₱0 years** from the idle-funds benchmarks (and from the gap score's effort, if it is restored).

**Branding**

16. **AGAPe favicon:** replaces the default Next.js favicon.

---

## 11. Assumptions index

| Code | Assumption |
|---|---|
| A1 | Poverty = PSA SAE 2021; 36 cities use official city estimates |
| A2 | Crosswalk matches about 96–100% automatically |
| A3 | Income class 2020/2022 fallback; peer group = type × ARI quintile |
| A4 | ARI values are in pesos |
| A5 | A user's revenue estimate overrides the projection |
| A6 | Revenue growth default: 3-year mean, clamped −10%/+25% |
| A7 | 70% thematic split: rule table, hazard/exposure band × vulnerability (§2.5) |
| A8 | No costs for non-structural options |
| A8b | Non-structural priorities: one rule per item on the risk basis or vulnerability indicators (§2.5) |
| A10 | Fixed effects instead of a population control |
| A11 | No LGU casualty outcome |
| A12 | Absent from DROMIC = 0 |
| A14 | PCODE↔PSGC; boundaries matched by province + name first |
| A15 | Meta 30 m population |
| A16 | API cold start on a free host |
| A17 | Full Disclosure Policy issuance number to verify |
| A18 | Fixed hazard/exposure cut-offs (10/20/35/50%) |
| A19 | One repo |
| A20 | Same-year actual ARI as the 5% base (sensitivity-checked) |
| A21 | At-the-floor band ±0.25 points |
| A22 | Fixed share bands 4 / 4.75 / 5.25 / 6% |
| A23 | Exact ₱0 70% spending = possible reporting gap ("for review") |
| A24 | Intervention costs in 2025 prices by award year via PSA CMWPI (NCR, All Items, 2018 = 100), applied nationally |
