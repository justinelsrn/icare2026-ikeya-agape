# [Project name]: LGU disaster budget decision support

> Working draft. Sections marked _TODO_ are filled in during phases P6–P8.

## 1. Project Title and Overview

**[Project name]** helps LGU Budget Offices and Local DRRM Offices **monitor, evaluate and improve** how they budget the Local DRRM Fund (LDRRMF). It checks budgets against RA 10121, compares disaster risk with spending effort, and suggests an allocation and interventions grounded in historical costs and before-after impact evidence. Outputs are advisory, with legal citations; they are not legal rulings.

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

_TODO: data joins, compliance rules, vulnerability (sensitivity + adaptive capacity), hazard × exposure × vulnerability risk, gap score, intervention cost table, impact evidence, assumptions and limits._

### Known limitations

- **5% rule base is actual income, not estimated revenue.** RA 10121 Sec. 21 sets the LDRRMF at no less than 5% of *estimated* revenue from regular sources. No open dataset publishes each LGU's estimated revenue (it appears only in each LGU's budget documents), so the DSS compares the LDRRMF with the **same-year actual Annual Regular Income (ARI)** from BLGF. Where actual income differs from the estimate used when the budget was adopted, an LGU can show "below" or "pass" when its own budget documents say otherwise; for example, the Mandanas increase raised 2022 income above many earlier estimates. Results are therefore labeled indicators, and the Improve tab lets an LGU enter its own estimate.
- **Cities and municipalities only.** Provincial governments' own LDRRMF is excluded; province, region and national figures are aggregates of their cities and municipalities, for comparison.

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

External sources are reported to the Organizing Committee with these links.

## 9. Video Pitch Presentation Link

_TODO: unlisted YouTube link._

## License

Code: MIT (see `LICENSE.md`). Data keeps its source license; see the table in `LICENSE.md`.
