# Data pipeline (P1)

Builds the tables in `backend/data/processed/` that the API loads at startup. `backend/data/` is
gitignored, so run this once after cloning (inputs: the starter data in `data/` and `hazard/Boundaries`).

```
cd backend
pip install -r requirements-pipeline.txt
python -m pipeline.run        # ~1 minute; needs ../data (starter data) and ../hazard/Boundaries
```

| Output | Grain | What it holds |
|---|---|---|
| `lgus.parquet` | 1,634 cities and municipalities | PSGC, names, map code, peer group, vulnerability (all), hazard / exposure / risk (NCR), need, effort and gap scores |
| `lgu_finance.parquet` | LGU × year, 2018–2025 | LDRRMF 70% fund and QRF (appropriated, spent), ARI, shares, utilization, checks M1–M5 |
| `finance_benchmarks.parquet` | level × area × year | medians and totals by province, region, peer group and nation, for comparison |
| `intervention_costs.parquet` | intervention type | DPWH flood-control cost quartiles (P25 / median / P75) in 2025 prices, plus `*_nominal` |
| `lgu_projects.parquet` | project | flood-control projects placed in towns by DPWH coordinates (no contractor names); also the map's project layer (`GET /map/projects`) |
| `intervention_timeliness.parquet` | region × intervention type | median planned and actual build days, % finished within 7 days of target, % more than 30 days late (national rows plus regions with 20+ contracts) |
| `impact_estimates.parquet` | intervention type (+ all pooled) | stacked DiD effect on affected families, 95% CI, n towns, pre-trend p, verdict, event study |
| `lgu_impacts.parquet` | LGU × year, 2017–2025 | affected families, damaged houses and completed DPWH flood-control contracts (descriptive) |
| `lgu_crosswalk.parquet/.csv` | BLGF spelling | BLGF province + LGU name → PSGC, with the match method |
| `boundaries.topojson` | shape | simplified municipal boundaries keyed by PSGC (~2.5 MB) |

## Key decisions

- **Join:** BLGF has no PSGC, so names are normalized (`names.py`) and matched by province, then by alias
  province (renamed or split provinces such as Maguindanao), then by a nationally unique name. All 2,196
  spellings match; `match_method` records how.
- **Map codes:** matched by province and name first, because boundary codes for the Maguindanao split
  differ from both census codes and PSGC. The 8 BARMM Special Geographic Area shapes have no BLGF data.
- **5% rule base:** same-year ARI as defined in the RA 11964 IRR (realized regular-source revenue incl. the NTA,
  from the SRE submitted to BLGF). RA 10121 uses the *estimated* regular revenue, which no open dataset publishes
  per LGU; LDRRMF appropriations bunch at 5% of same-year ARI (25% of LGU-years within ±0.05 pp, vs 2% for prior-year
  ARI), so `check_floor` and `floor_gap_pesos` use it.
- **M1 `check_floor`:** `below` (< 4.75% of ARI), `at_floor` (4.75–5.25%, `AT_FLOOR_BAND_PP`), `above` (> 5.25%)
  or `no_data`. The band shows budgeting at the legal minimum and absorbs the estimate-vs-actual timing gap;
  M5 flags 3+ consecutive at-floor years. Benchmarks report `share_meeting_floor_pct` (>= 5%) and
  `share_at_floor_pct`. See the root README §5.
- **Peer group:** LGU type × quintile of latest ARI (income class is blank from 2023).
- **Gap:** need (risk in NCR, vulnerability elsewhere) minus effort (LDRRMF share of income and 70%-fund
  use, 2023–2025 averages), both as percentile ranks in the comparison set. Exploratory indicator only.
- **Impact evidence:** outcome = log(1 + affected families) per town-year from sakuna (DSWD DROMIC,
  CC BY 4.0, auto-downloaded to `data/reference` on first run). Treatment = first completed DPWH "Flood
  Control & Drainage" contract in the town, 2016–2025, typed from its description. Stacked DiD with
  same-province not-yet-treated controls, window −3..+2 years, town and province-year fixed effects,
  province-clustered standard errors. Verdict "not enough data" if fewer than 30 treated towns or the
  pre-trend test has p < 0.05. Average effect of a project type, never an audit of a project or LGU.
- **Timeliness:** from the flood-control file's `start_date`, `completion_date_original` (target) and `completion_date_actual`. Completed contracts only (Jul 2022 to May 2025), so works still running late are missing and late shares are a lower bound. Typical durations for planning, not a rating of any project, contractor or LGU.
- **Cost prices:** contracts are restated to `PRICE_TARGET_YEAR` (2025) prices by award year (`infra_year`): cost × index(2025) ÷ index(year), using `reference/price_index.csv` (PSA Construction Materials Wholesale Price Index in NCR, All Items, 2018 = 100, annual averages; source and access date in its header). To use another index, replace that file with the same `year,index` columns and header keys. `lgu_projects` keeps nominal costs.
- **Scope:** cities and municipalities only. Provincial governments' own LDRRMF is excluded, so national
  unspent totals here (₱21–28B a year since 2022) are lower than all-LGU totals (₱27–35B).
