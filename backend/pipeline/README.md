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

## Hazard and exposure (`build_hazard.py`)

The raw NOAH hazard maps in `hazard/` (~24 GB of province zips, gitignored) are reduced to small files in
`data/processed/` that **are committed**, so `pipeline.run` and the API work from a fresh clone without them.
Rebuild only when the source maps change:

```
cd backend
python -m pipeline.build_hazard --layers flood5 flood25 flood100 --region PH13   # NCR floods, exposure, flood overlay
python -m pipeline.build_hazard --layers landslide ssa1 ssa2 ssa3 ssa4 --region PH13 --skip-exposure  # NCR only
python -m pipeline.build_hazard --layers flood5 flood25 --skip-exposure  # nationwide (~1.5 h first run)
python -m pipeline.build_hazard --layers flood100 --skip-exposure         # nationwide (several hours first run)
python -m pipeline.run                                                  # then refresh lgus.parquet etc.
```

Those commands built the committed files: **flood 5-, 25- and 100-year are nationwide; landslide and storm surge
are NCR only for now** (blank elsewhere).
Running `python -m pipeline.build_hazard` with no options builds every layer nationwide (several hours on first
run, mostly the 12 GB of landslide maps). Each run updates only the layers and LGUs it built and keeps the rest of
`hazard_by_lgu.csv`; `--workers N` sets the number of processes.

**Inputs in `hazard/`.** One folder per layer; every shapefile inside it, zipped (read in place, no unzipping)
or loose, is one province map. A loose `.shp` that is also inside a zip is read once. Levels: 1 low, 2 medium, 3 high;
other values are ignored and logged.

| Layer key | Folder | Level field |
|---|---|---|
| `flood5`, `flood25`, `flood100` | `Flood/5yr`, `Flood/25yr`, `Flood/100yr` | `Var` |
| `landslide` | `Landslide/LandslideHazards` | `LH` |
| `ssa1`–`ssa4` | `Storm Surge/StormSurgeAdvisory1`–`4` | `HAZ` |

Also `Boundaries/phl_admin3.shp` (HDX COD-AB, the same boundaries as the web map) and, for exposure,
`Population/phl_{general,elderly_60_plus,children_under_five}_2020_csv.zip` (Meta, HDX).
Not used: `Landslide/DebrisFlowAlluvialFan` (national debris-flow / alluvial-fan susceptibility, a different scale).

| Output | Grain | What it holds |
|---|---|---|
| `hazard_by_lgu.csv` | 1,642 cities and municipalities | `adm3_pcode` (map code), names, `area_sqkm`, then `{layer}_c{1-3}_pct` (share of land, 0–100) and `{layer}_c{1-3}_sqkm` per layer |
| `hazard_by_lgu_ncr.csv` | 17 NCR LGUs | the NCR rows of the above, read by `pipeline.run`; written once every layer is built for NCR |
| `exposure_ncr.csv` | 17 NCR LGUs | Meta 2020 `pop`, `eld` (60+), `kid` (under 5); `f{5,25,100}_pop_c{1-3}`, `_eld_exposed`, `_kid_exposed` (any level), `_exposed_pct` |
| `hazard_overlay_{flood100,landslide,storm_surge}.geojson` | hazard level, NCR | polygons per level (`hazard`, `level`, `label`) for a map overlay; storm surge = SSA 4 (worst advisory) |

**Method.** (1) Per province map, in parallel: polygons are split into parts and repaired one by one
(`make_valid`; repairing a 100k-part multipolygon whole takes minutes), 3D coordinates are dropped, and parts are
cut by municipal boundaries pre-cut into a 4 km grid (cheap intersections against detailed coastlines). The pieces
are cached as GeoParquet in `hazard/.build_cache/`, keyed by zip path, size and date. (2) Per LGU: the pieces of
every map that covers it are unioned per level, so duplicate or overlapping province maps (e.g. `Samar.zip` also
holds Eastern and Northern Samar) are not double-counted; where maps disagree, the higher level wins. A set operation GEOS cannot do on bad geometry is retried on 1 cm to 1 m precision grids, then on repaired inputs; as a last resort it runs part by part and drops the failing parts, so a level is never overstated, and the run lists those LGUs (none in the committed build). Areas are
measured in UTM 51N (EPSG:32651; western Palawan lies outside the zone, area distortion there is < 0.5%, shares
are ratios and barely move). Exposure: a population grid point counts in the level its LGU's polygons place it.
Column names match the earlier one-off `haz2.py` / `expo.py` tables.

**Reading the table.** A blank cell means that layer has not been built for that LGU (today: landslide and storm
surge outside NCR). A 0 means no mapped hazard area: either none, or no NOAH map for that place
(e.g. inland provinces have no storm-surge map; the `Flood/100yr/TawiTawi.zip` received was empty). Check coverage
before reading 0 as "safe".

**Overlays** (NCR only; national ones would be tens of MB; flood 4.4 MB, storm surge 0.4 MB, landslide 0.06 MB) are simplified for the web: 25 m tolerance
(Douglas–Peucker, topology preserved within each level), parts under 2,500 m² dropped, reprojected to EPSG:4326,
coordinates rounded to 5 decimals (~1 m). Levels are simplified separately, so shared edges can show hairline gaps
at high zoom.

**Source and license.** Flood, landslide and storm-surge maps: Project NOAH, UP NOAH Center / UP Resilience
Institute (https://noah.up.edu.ph). The metadata shipped with the data (`hazard/*/metadata_*.txt`) states they are
licensed under the Open Data Commons Open Database License (ODbL); the derived tables and overlays are shared under
the same license. Population: Meta High Resolution Population Density Maps 2020 (HDX), CC BY 4.0.

## Impact monitoring (`build_impact_monitoring.py`)

```
python -m pipeline.build_impact_monitoring                # after build_hazard (flood100) and run; maps Metro Manila
python -m pipeline.build_impact_monitoring --region all   # maps every LGU
```

| Output (committed) | Grain | What it holds |
|---|---|---|
| `impact_monitoring_projects.parquet` | contract | DPWH flood-control works completed since 2018: LGU, type, program year, cost, completion date, whether the location is verified, and the 100-year flood level at the point (blank = unverified or not in the map region) |
| `impact_monitoring_maps.parquet` | LGU (Metro Manila) | boundary and 100-year flood zones as SVG paths on a 600-unit grid, plus the numbers to place points on them |

A work belongs to the LGU its record names (BetterGov `municipality`, else the town in the contract title), or to the one
its point falls in when it names none. Its location is verified when the point is inside that LGU or within 500 m of it;
the others stay in the list but off the map. Maps are simplified for print (about 25 KB per LGU); use `hazard_by_lgu.csv` for areas.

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
