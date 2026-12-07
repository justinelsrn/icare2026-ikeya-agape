# AGAPe: LGU disaster budget decision support

> Working draft. Sections marked _TODO_ are filled in during phases P6–P8.

## 1. Project Title and Overview

**AGAPe** helps LGU Budget Offices and Local DRRM Offices **monitor, evaluate and improve** how they budget the Local DRRM Fund (LDRRMF). It checks budgets against RA 10121, profiles disaster hazard, exposure and vulnerability, and suggests an allocation and the structural works the 70% fund can pay for, sized with historical DPWH costs. Outputs are advisory, with legal citations; they are not legal rulings.

Deliverables: a Policy Decision Support System (this repository) and a policy brief (sections 3, 5 and 6 below).

### Decision Support System (DSS) overview

**Who it is for.** The Local Budget Office and the Local DRRM Office of a city or municipality, when they prepare and review the Local DRRM Fund (LDRRMF), plus the DILG, OCD and BLGF staff who oversee it. Citizens and journalists can use the same views to follow how disaster money is budgeted and spent.

**What it answers.** AGAPe turns public BLGF, DPWH, PSA and UPRI Project NOAH data into three questions an LGU can act on, one tab each in the LGU panel:

| Tab | Question | What it shows |
|---|---|---|
| **Monitor** | Did we follow the rules last year? | Regular income (ARI), LDRRMF and its share of ARI, unspent funds and use of the 70% fund for the year on the map's slider (2018–2025). Five checks with legal citations: M1 at least 5% of regular income (RA 10121 Sec. 21, ARI per the RA 11964 IRR); M2 a 30% Quick Response Fund (NDRRMC-DBM-DILG JMC 2013-1); M3 use of the 70% fund; M4 idle funds (under half spent in any of the last 3 years); M5 budgeting at the floor for 3 or more straight years. |
| **Evaluate** | What are we budgeting for? | Hazard (share of land in NOAH flood, landslide and storm-surge zones), exposure (residents in 100-year flood zones), vulnerability (sensitivity and adaptive capacity from PSA census and poverty data) and risk classes 1–5, plus the DPWH flood-control projects completed in the LGU by year. |
| **Learn** | What should next year's plan look like? | The LGU enters its estimated revenue (or uses a labeled projection), proposed LDRRMF and QRF, and the hazards it plans for. AGAPe checks the plan, recommends the higher of the proposal and the 5% floor, splits the 70% fund across prevention and mitigation, preparedness, and rehabilitation by a published rule table driven by hazard and vulnerability, and lists eligible works with typical costs (DPWH contracts, 2025 prices), typical build times, and how many residents they could potentially protect. Non-structural items (early warning, evacuation centres, drills, risk mapping, risk transfer) are marked "Priority" when the LGU's own hazard or vulnerability data triggers them, with the reason. |

**The map.** The home page is a map of all 1,634 cities and municipalities. Users switch between the 5% floor check, disaster-fund share, 70% fund spent, unspent LDRRMF, vulnerability, and, for Metro Manila, hazard, exposure and risk. A toggle overlays DPWH flood-control project locations. The selected LGU, metric and year stay in the URL, so a view can be shared as a link.

**The printable advisory.** From Learn, "Open advisory" produces a one-page plan advisory (`/lgu/[psgc]/plan`, A4 or Letter) that a budget officer can attach to the Local Budget Call or bring to the Local DRRM Council. It holds the checks, the recommended allocation, the risk basis, the intervention options and next steps, each with its legal citation and data source.

**How the pieces fit.**

```mermaid
flowchart LR
  A[BLGF LDRRMF + ARI<br/>DPWH / BetterGov contracts<br/>PSA census + poverty<br/>NOAH hazard + Meta population] --> B[Pipeline<br/>python -m pipeline.run]
  B --> C[(Processed tables<br/>backend/data/processed)]
  C --> D[FastAPI<br/>/lgus, /map, /advise, /policy]
  D --> E[Map + LGU panel<br/>Monitor / Evaluate / Learn]
  E --> F[Printable advisory]
```

Policy constants (5%, 30%, the at-the-floor band, citations) live in one place on the backend and are served by `GET /policy`, so a rule change is a one-line edit.

**Coverage.** Budget checks, vulnerability and the plan advisory cover every city and municipality, 2018–2025. Hazard, exposure and risk classes cover the 17 Metro Manila LGUs (the pilot, see [Key empirical findings](#key-empirical-findings-from-the-metro-manila-pilot)); elsewhere, Learn sizes the split from NOAH land-area shares and vulnerability. Provinces are not assessed.

**What it is not.** Every result is an advisory indicator with its citation, not a legal ruling or an audit finding. An exact ₱0 is shown "for review" because it may be a reporting gap. AGAPe recommends no work over another, because our impact test found no reliable effect to rank them by (see [Impact evidence](#impact-evidence-tested-not-shown-in-the-app)).

## 2. Team Members

_TODO: [Team name], members and roles._

## 3. Policy Overview

_TODO: governance gap and recommendations R1–R5._

## 4. Technology Stack

| Layer | Stack |
|---|---|
| Frontend (`frontend/`) | Next.js 16 (App Router, TypeScript), Tailwind CSS v4, MapLibre GL |
| Backend (`backend/`) | Python, FastAPI, pandas, pyarrow |
| Data processing | Python scripts (pandas, geopandas) producing parquet/CSV tables |
| Hosting | Vercel (frontend), Render (backend) |

## 5. Methodology

_TODO: data joins, compliance rules, vulnerability (sensitivity + adaptive capacity), hazard × exposure × vulnerability risk, intervention cost table, assumptions and limits._

### Known limitations

- **5% rule base: same-year Annual Regular Income (resolved; a timing gap remains).** RA 10121 Sec. 21 sets the LDRRMF at no less than 5% of *estimated* revenue from regular sources. The DSS uses BLGF's same-year Annual Regular Income (ARI), which the RA 11964 IRR defines as regular-source revenue actually realized on a cash basis, including the NTA and shares in national wealth, excise, VAT and ecozone taxes, excluding non-recurring receipts, computed from the Statement of Receipts and Expenditures submitted to BLGF. A sensitivity check on 2018–2025 cities and municipalities supports this base:
  - BLGF's ARI matches that definition: it equals local sources + NTA + other national shares + interest in every row (NTA 64.0%, local sources 31.8%, other shares 3.8%, interest 0.4%).
  - LGUs budget against it: 25.1% of LGU-years put the LDRRMF within ±0.05 pp of 5% of same-year ARI (median 4.98%), in every year (21–32%), versus 2.3% for prior-year ARI and 1.0% for ARI two years earlier.
  - A prior-year proxy for the estimate would mislead: it misses the realized ARI by a median 11.2% (within 10% only 46.4% of the time) and would raise the pass rate from 43.4% to 76.6%.
  
  The residual gap is timing: the budget is set on an estimate, and 73.8% of LGU-years sit within ±0.5 pp of 5%. The 5% check therefore has three statuses: below the floor (< 4.75% of ARI), at the floor (4.75–5.25%, which also makes budgeting at the legal minimum visible) and above the floor (> 5.25%); in 2025, 237 cities and municipalities are below, 1,125 at and 266 above the floor (6 have no data). Results are labeled indicators, and the Improve tab takes the Local Finance Committee's estimate when an LGU has it.
- **Exact ₱0 spending is shown "for review".** 451 city/municipality-years (271 LGUs) report exactly ₱0 spent from a funded 70% fund, from 106 in 2018 to 26 in 2025 (Manila reports ₱0 for 2024 and 2025). An exact zero can be a reporting gap, so the use-of-fund and idle-funds checks show "For review" with that note, not "Needs attention", and the numbers stay as BLGF reports them. The benchmarks' idle-funds share still uses the reported values.
- **Disaster-fund share map uses fixed bands.** > 6%, 5.25–6%, 4.75–5.25% (the 5% check's "at the floor"), 4–4.75% and < 4%, the same every year. Yearly quintiles were only about 0.1 points wide because most LGUs budget close to 5%.
- **The risk-vs-spending gap score was dropped from the app:** NCR vulnerability is constant, ordinal classes were multiplied, and peer-relative rankings of named LGUs were judged too unreliable.
- **Pesos are nominal by design, except intervention costs (2025 prices).** The 5% floor, the 70/30 split and the use of the 70% fund compare amounts from the same year, so inflation cancels out. The revenue projection in Improve also stays nominal, because LGUs budget in current pesos and the 5% floor applies to that nominal estimate. Intervention cost ranges pool DPWH contracts awarded 2018–2025, so each contract is restated to 2025 prices: cost × index(2025) ÷ index(award year), with nominal values kept alongside. The index is PSA's Construction Materials Wholesale Price Index (CMWPI) in NCR, All Items, 2018 = 100, annual averages (2018: 100.0, 2022: 115.3, 2025: 122.1), from `backend/pipeline/reference/price_index.csv`. It measures NCR wholesale prices and is applied to contracts nationwide. Restating raised median costs by 2–9% (e.g. flood mitigation structure ₱49.0M → ₱51.0M, revetment ₱60.3M → ₱65.9M). Construction materials prices rose less than consumer prices over 2018–2025 (+22.1% vs +28.2% for the general CPI), so an earlier CPI-based restatement overstated costs by 2–5%. The per-LGU project chart in Evaluate shows nominal pesos, as contracted.
- **The 70% fund split is a rule table, not a benchmark (A7).** BLGF has no thematic breakdown, so `/advise` keeps rehabilitation and recovery at 20% and picks prevention/mitigation vs preparedness from the worst hazard in the plan and vulnerability. Shares of the 70% fund: low hazard (class 1–2) 30/50/20, or 25/55/20 at vulnerability 4–5; medium (class 3) 40/40/20 or 35/45/20; high (class 4–5) 50/30/20 or 45/35/20. The hazard row is the exposure class (residents in medium or high 100-year flood zones) for Metro Manila flood, otherwise the share of land in medium or high NOAH zones (<10/10–20/20–35/35–50/>50% → class 1–5). For NCR, vulnerability is ranked within Metro Manila. Hazards at class 2 or more are pre-ticked in the plan form (flood if none). Risk never scales the peso total: the recommendation stays the higher of the proposal and the 5% floor.
- **Cities and municipalities only.** Provincial governments' own LDRRMF is excluded; province, region and national figures are aggregates of their cities and municipalities, for comparison.

#### To address after P5

- **Revenue projection in Advise is simple.** When an LGU does not enter its own estimate, next year's revenue is the latest reported ARI grown at the average nominal growth of the last 3 years, clipped to -10%..+25% a year. It is a placeholder for the LGU's budget estimate, not a forecast.
- **Source unit labels are wrong.** BLGF title blocks say "In Php Million", but the values are raw pesos (e.g. Makati 2025 ARI ≈ ₱18.6B). The pipeline reads them as pesos and never scales by 1e6. If a future BLGF release fixes the label *and* rescales the values, `pipeline/finance.py` must change too; before using a new release, check that median ARI is in the 1e5–1e8 range (raw pesos), not 0.1–100 (millions).
- **An ARI of 0 is treated as missing.** 27 city/municipality-years report an ARI of exactly 0 (not reported, not true zero income). They show as "no data" in the 5% check, and peer groups use the latest year with a reported ARI. Whether these are reporting gaps or data errors has not been checked with BLGF.
- **Processed data is not versioned.** `backend/data/processed` is gitignored; every clone must run `python -m pipeline.run`, and results depend on the local copy of `data/` and `hazard/Boundaries`.
- **The API imports the pipeline.** `app/core/policy.py` re-uses thresholds from `pipeline/config.py`, so `backend/pipeline` must ship with the API (e.g. on Render).

### Impact evidence (tested, not shown in the app)

We tested whether DPWH flood-control works reduced disaster impacts, so that the advisory could say which works pay off. For each project type, a before-after / difference-in-differences comparison looked at families affected by typhoons and monsoon floods (DSWD DROMIC, cleaned by [sakuna](https://github.com/OrcaDS/sakuna), CC BY 4.0), from 3 years before to 2 years after a town's first completed project of that type, against same-province towns without one yet (log scale).

**Result: inconclusive.** Pooled over all flood-control works, affected families changed by −14% (95% CI −34% to +11%; 386 towns vs 1,035 comparison towns). Every one of the seven project types also showed no clear change (confidence intervals crossing zero, e.g. flood mitigation structures −17%, −34% to +6%). Likely reasons:

- **Short follow-up:** at most 2 years after completion.
- **Targeting:** projects go to towns that already flood, so treated and comparison towns differ.
- **Spillover:** works upstream also protect towns downstream, including comparison towns.
- **Storm-to-storm variation:** one strong typhoon swamps any trend over a few years.
- **What DROMIC counts:** affected families reflect DSWD response and reporting, not physical damage.

Because no estimate is reliable enough to steer a budget, the app does not show it: the advisory lists the works the 70% fund can pay for, with typical costs, and recommends none over another. The `/evidence` endpoint and pipeline remain in the backend for reference.

**Policy implication:** effects of flood-control spending can only be measured if LGUs and DPWH record project completion with PSGC codes and track outcomes (affected families, damage) in the areas served. This is a systemic data gap, not a finding about any project, LGU or contractor.

## 6. Insights and Analyses

_TODO: national charts with sources._

### Key empirical findings from the Metro Manila pilot

Metro Manila's 16 cities and 1 municipality are the pilot where AGAPe has all three risk layers: UPRI Project NOAH flood hazard, Meta 2020 population exposure and PSA-based vulnerability. The findings below are aggregates across the 17 LGUs or across groups of them. They are exploratory indicators about how the system works, not findings about any LGU, official or contractor. Per-LGU profiles are in the app.

| Indicator (NCR, cities and municipality) | Value | Source |
|---|---|---|
| Residents in medium or high 100-year flood zones | 4.05M of 13.13M (30.8%) | NOAH × Meta 2020 |
| LGUs with ≥ 35% of residents in those zones (exposure class 4–5) | 6 of 17 | NOAH × Meta 2020 |
| LDRRMF appropriated, 2025 | ₱9.15B (20% of the national total) | BLGF |
| LDRRMF unspent, 2025 | ₱4.53B (49%) | BLGF |
| Unspent each year, 2022–2025 | ₱3.76B–₱4.57B | BLGF |
| Median LDRRMF share of regular income (ARI), 2025 | 5.33% (national 4.99%) | BLGF |
| LGUs with an exact 70/30 split | 65% in 2025; 82–94% in 2021–2024 | BLGF |
| 70% fund less than half spent, 2025 | 6 of 17 (35%; national 27%) | BLGF |
| DPWH flood-control contracts in NCR, 2022–2024 | ₱48.0B, about 2× the LGUs' combined LDRRMF | BetterGov / DPWH |

**1. Metro Manila budgets above the floor, but the budget does not follow flood risk.** In 2025, 9 LGUs were above 5% of regular income, 4 at the floor and 4 below. The NCR median share (5.33%) is higher than the national median (4.99%), and only 24% of NCR LGUs sit at the floor versus 69% nationally. But the share hardly moves with exposure: over 2023–2025, the 6 most exposed LGUs averaged 5.15% of income against 5.33% for the other 11 (Spearman ρ = −0.14 between exposure and share). Median LDRRMF per resident in 2025 was ₱424 in risk class 3 LGUs and ₱845 in class 2. *What it means:* the 5% rule sets a floor, not a size. Budget offices need a risk basis at preparation time (**R2**).

**2. The most exposed LGUs spend the smallest share of their mitigation fund.** Over 2023–2025, the median LGU in exposure class 4–5 spent 41% of its 70% fund, against 72% in classes 2–3 (Spearman ρ = −0.31). Two of the three years with an exact ₱0 reported spending fall in the high-exposure group; these may be reporting gaps and are shown "for review". *What it means:* where the need is highest, money waits longest. A mid-year utilization flag with technical assistance targets this (**R3**). With 6 LGUs in the group, this is a pattern to watch, not a measured effect.

**3. About half the disaster fund goes unspent every year.** NCR LGUs left ₱3.76B–₱4.57B of the LDRRMF unspent in each year from 2022 to 2025, 49% of the ₱9.15B appropriated in 2025. NCR holds 20% of the national LDRRMF and 20% of the ₱22.2B unspent nationally. Unspent balances move to a trust fund for five years, so this is not lost money, but BLGF reports only totals, so no one can tell from public data whether it is saved for a purpose or idle (**R1**).

**4. The split is set by template, not by local risk.** In 2021–2024, 82–94% of NCR LGUs reported a Quick Response Fund of exactly 30%, the legal minimum, whatever their flood exposure. BLGF publishes no breakdown of the 70% fund by thematic area, so whether flood-exposed LGUs put more into prevention and mitigation cannot be checked. *What it means:* publish LDRRMF use by thematic area and item, PSGC-coded (**R1**).

**5. National flood works dwarf local DRRM budgets and are planned separately.** DPWH awarded ₱16.5B, ₱16.7B and ₱14.9B of flood-control contracts in NCR in 2022, 2023 and 2024, about twice the 17 LGUs' combined LDRRMF in those years (₱7.1B, ₱7.7B, ₱8.3B). The median NCR contract is ₱47.4M, about a sixth of the median LGU's 70% fund (₱287M in 2025), and NCR works take a median 204–260 days to build, 81–98% on time. Nothing in public data links a DPWH contract to the LGU's DRRM plan. *What it means:* a joint LGU–DPWH pipeline would let the LDRRMF cover drainage, maintenance and non-structural measures while co-financing large works (**R4**). Our test of whether these works reduced affected families was inconclusive (−14%, 95% CI −34% to +11%; see [Impact evidence](#impact-evidence-tested-not-shown-in-the-app)), so outcome tracking is needed first (**R5**).

**Limits of the pilot.** 17 LGUs is a small group, so differences between classes are descriptive. All 17 are vulnerability class 1 nationally, so the pilot ranks vulnerability within Metro Manila. Hazard and exposure both come from the NOAH 100-year flood map (correlation 0.94). BLGF covers only 11–13 NCR LGUs before 2022, so trends use 2022–2025. Pesos are nominal. DPWH contracts are national projects, not LGU-procured works, and the BetterGov data concentrate in 2022–2024. See [Known limitations](#known-limitations).

## 7. Setup and Installation Guide

Prerequisites: Python 3.12+ and Node.js 20+.

**Backend** (Python virtual environment in `.venv/` at the repo root):

```bash
python -m venv .venv            # once, if .venv does not exist
.venv\Scripts\activate          # Windows; macOS / Linux: source .venv/bin/activate
pip install -r backend/requirements.txt
cd backend
copy .env.example .env          # optional overrides (cp on macOS / Linux)
uvicorn app.main:app --reload --port 8000
```

Check http://localhost:8000/health and the interactive docs at http://localhost:8000/docs.

**Frontend** (from `frontend/`):

```bash
npm install
copy .env.example .env.local    # sets NEXT_PUBLIC_API_BASE_URL
npm run dev
```

Open http://localhost:3000. The home page shows a green "API" badge when the backend is reachable. The design system is at `/design`.

**Configuration**

| Variable | Where | Default | Purpose |
|---|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | frontend | `http://localhost:8000` | Backend URL (inlined at build time) |
| `DSS_CORS_ORIGINS` | backend | `["http://localhost:3000"]` | Allowed frontend origins (JSON list) |
| `DSS_DATA_DIR` | backend | `data/processed` | Folder of processed tables loaded at startup |

## 8. Data Source(s)

| Source | Use | Link | License |
|---|---|---|---|
| BLGF LDRRMF and Annual Regular Income (starter data) | Compliance, utilization, fiscal capacity | ICARE 2026 data repository | Repository terms |
| BetterGov DPWH contracts and Flood Control (starter data) | Intervention costs, project timing | ICARE 2026 data repository | Repository terms |
| UPRI Project NOAH hazard maps (flood 5/25/100-yr, landslide, storm surge), nationwide by province; derived per-LGU tables and NCR overlays in `backend/data/processed` (`python -m pipeline.build_hazard`) | Hazard | https://noah.up.edu.ph | ODbL |
| Meta High Resolution Population Density Maps 2020 | Exposure | https://data.humdata.org/dataset/philippines-high-resolution-population-density-maps-demographic-estimates | CC BY 4.0 |
| PSA 2020 Census tables via OCHA / HDX | Sensitivity and adaptive capacity indicators | https://data.humdata.org/organization/ocha-philippines | CC BY |
| HDX COD-AB Philippines boundaries | Map, spatial joins | https://data.humdata.org/dataset/cod-ab-phl | CC BY-IGO |
| PSA City/Municipal Small Area Poverty Estimates 2021; official 2021 poverty statistics | Poverty (sensitivity) | https://psa.gov.ph/statistics/poverty | PSA public statistics |
| sakuna (DSWD DROMIC, cleaned) | Impact outcomes | https://github.com/OrcaDS/sakuna | CC BY 4.0 |
| PSA Construction Materials Wholesale Price Index (CMWPI) in NCR, 2018 = 100 (Statistical Tables, October 2026) | Intervention costs in 2025 prices | https://psa.gov.ph/statistics/price-indices/cmwpi | PSA public statistics; cite PSA |

External sources are reported to the Organizing Committee with these links.

## 9. Video Pitch Presentation Link

_TODO: unlisted YouTube link._

## License

Code: MIT (see `LICENSE.md`). Data keeps its source license; see the table in `LICENSE.md`.
