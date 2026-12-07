# AGAPe: LGU disaster budget decision support

> Working draft. Sections marked _TODO_ are filled in during phases P6–P8.

## 1. Project Title and Overview

**AGAPe** helps LGU Budget Offices and Local DRRM Offices **monitor, evaluate and improve** how they budget the Local DRRM Fund (LDRRMF). It checks budgets against RA 10121, profiles disaster hazard, exposure and vulnerability, and suggests an allocation and the structural works the 70% fund can pay for, sized with historical DPWH costs. Outputs are advisory, with legal citations; they are not legal rulings.

Deliverables: a Policy Decision Support System (this repository) and a policy brief (sections 3, 5 and 6 below).

### Decision Support System (DSS) overview

**Users.** The DSS is for Local Budget Offices and Local DRRM Offices of cities and municipalities when they prepare the Local DRRM Fund (LDRRMF), and for DILG, OCD and BLGF staff who review it. AGAPe joins public BLGF, DPWH, PSA and UPRI Project NOAH data, and each LGU panel answers three questions:

| Tab | Question | What it shows |
|---|---|---|
| **Monitor** | Did the LGU follow the rules? | Five checks for any year from 2018 to 2025, each with its legal basis: at least 5% of regular income (RA 10121 Sec. 21; ARI per the RA 11964 IRR), a 30% Quick Response Fund (JMC 2013-1), use of the 70% fund, idle funds, and budgeting at the floor for 3 or more years. |
| **Evaluate** | What is the LGU budgeting for? | Hazard, exposure, vulnerability and risk classes (1–5), and the DPWH flood-control works completed in the LGU. |
| **Learn** | What should next year's plan be? | Checks a draft budget, recommends the higher of the proposal and the 5% floor, and splits the 70% fund using a published rule table based on hazard and vulnerability. It lists eligible works with typical costs, build times and the number of residents they could protect, and marks the non-structural measures that the LGU's own data make a priority. |

**Map.** The home map covers all 1,634 cities and municipalities. It shows the 5% check, the fund's share of income, use of the 70% fund, unspent funds, vulnerability, and, for Metro Manila, hazard, exposure and risk. DPWH project locations can be shown as an overlay.

**Advisory.** Learn exports a one-page printable advisory for the Local Budget Call or the Local DRRM Council. It holds the checks, the allocation, the risk basis and the options, each with its citation and data source.

```mermaid
flowchart LR
  A[BLGF · DPWH · PSA · NOAH · Meta] --> B[Pipeline] --> C[(Processed tables)] --> D[FastAPI] --> E[Map + Monitor / Evaluate / Learn] --> F[Printable advisory]
```

**Coverage.** Budget checks and vulnerability cover every city and municipality. Hazard, exposure and risk cover the 17-LGU Metro Manila pilot. Provinces are not assessed.

**Safeguards.** Results are advisory indicators with citations, not legal rulings or audit findings. Exact ₱0 values are marked "for review" because they may be reporting gaps. AGAPe ranks no work above another, because the impact test found no reliable effect to rank them by. Policy thresholds sit in one backend file and are served by `GET /policy`, so a rule change is a single edit.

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

Metro Manila's 17 LGUs are the pilot with full hazard, exposure and vulnerability data. In this region, 4.05M of 13.13M residents live in medium or high 100-year flood zones. The figures below are aggregates. They are exploratory, systemic indicators, not findings about any LGU.

**1. Allocation follows the legal floor, not risk.** In 2025, 70% of LGUs outside NCR budgeted within 4.75–5.25% of regular income. NCR budgets a little more (median 5.33%), but its share hardly changes with flood exposure (Spearman ρ = −0.14). In 2021–2024, 82–94% of NCR LGUs set the Quick Response Fund at exactly 30%. The 5% rule works as a target, so the budget is not sized to local risk (**R2**).

![LDRRMF share of income, 2025](docs/figures/share-of-income-2025.png)

**2. About half the fund goes unspent.** NCR LGUs left ₱3.8–4.6B unspent each year from 2022 to 2025, 49% of the ₱9.15B budgeted in 2025. Unspent balances move to a trust fund, but BLGF publishes only totals, so no one can tell whether the money is reserved for a purpose or idle (**R1**, **R3**).

![LDRRMF spent and unspent, NCR](docs/figures/ncr-ldrrmf-spent-unspent.png)

**3. The most exposed LGUs use the least.** From 2023 to 2025, the six LGUs with 35% or more of residents in flood zones spent a median 41% of their 70% mitigation fund, against 72% for the other eleven. With six LGUs, this is a signal for technical assistance, not a measured effect (**R3**).

![Flood exposure vs 70% fund use](docs/figures/exposure-vs-fund-use.png)

**4. National flood works dwarf local budgets and are planned separately.** From 2022 to 2024, DPWH flood-control contracts in NCR totalled ₱48.0B, twice the LGUs' combined LDRRMF. No public identifier links these works to local DRRM plans, and our impact test was inconclusive (−14%, 95% CI −34% to +11%) (**R4**, **R5**).

![DPWH flood-control contracts vs LDRRMF, NCR](docs/figures/dpwh-vs-ldrrmf.png)

Limits: there are only 17 LGUs, BLGF coverage is thin before 2022, amounts are nominal pesos, and hazard and exposure come from one flood map. See [Known limitations](#known-limitations).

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
