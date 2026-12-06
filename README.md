# AGAPe: LGU disaster budget decision support

> Working draft. Sections marked _TODO_ are filled in during phases P6–P8.

## 1. Project Title and Overview

**AGAPe** helps LGU Budget Offices and Local DRRM Offices **monitor, evaluate and improve** how they budget the Local DRRM Fund (LDRRMF). It checks budgets against RA 10121, profiles disaster hazard, exposure and vulnerability, and suggests an allocation and the structural works the 70% fund can pay for, sized with historical DPWH costs. Outputs are advisory, with legal citations; they are not legal rulings.

Deliverables: a Policy Decision Support System (this repository) and a policy brief (sections 3, 5 and 6 below).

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

_TODO: charts with sources._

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
| UPRI Project NOAH hazard maps (flood 5/25/100-yr, landslide, storm surge), Metro Manila | Hazard | https://noah.up.edu.ph | ODbL |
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
