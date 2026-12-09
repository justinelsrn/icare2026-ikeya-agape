# Backend (FastAPI)

```
app/
  main.py            app factory, CORS, lifespan (loads data once)
  core/config.py     settings from env vars (prefix DSS_)
  api/router.py      registers feature routers
  api/routes/        one module per feature: health, lgus (search/monitor/evaluate), map, advise, evidence, reference
  schemas/           pydantic response/request models
  core/policy.py     legal rules, thresholds and citations (single source)
  domain/            business logic: monitor checks, evaluate, advise, map metrics (no FastAPI imports)
  services/          data access: DataStore (tables in memory) and LguRepository (typed queries)
data/processed/      tables built by the pipeline, loaded at startup (gitignored, except the committed per-LGU hazard, NCR exposure
                     tables and hazard overlays from pipeline.build_hazard: NOAH-derived, ODbL)
data/reference/      vulnerability table built earlier; sakuna DROMIC tables (CC BY 4.0, downloaded by the pipeline)
pipeline/            offline ETL: python -m pipeline.run (see pipeline/README.md)
```

Run from this folder with the root `.venv` active: `uvicorn app.main:app --reload --port 8000`. See the root README for setup.

## Endpoints (interactive docs at `/docs`)

| Method | Path | Returns |
|---|---|---|
| GET | `/health` | status and loaded tables |
| GET | `/lgus?q=&province=&limit=` | search by name, province or PSGC prefix |
| GET | `/lgus/{psgc}` | panel header: identity, peer group, 1–5 class badges (also `gap_score`, not shown in the app) |
| GET | `/lgus/{psgc}/monitor` | 2018–2025 finance history, checks M1–M5 with citations, peer/province/region/national comparisons |
| GET | `/lgus/{psgc}/evaluate` | hazard, exposure (NCR), sensitivity and adaptive-capacity indicators, projects by year (also need/effort/gap, not shown in the app) |
| POST | `/advise` | plan checks, recommended allocation (70% split from rule table A7, explained in `risk_basis`; `hazards` optional, default = hazards the NOAH maps show at class 2+), intervention menu with fit labels, actions |
| GET | `/evidence` | effect per intervention type: stacked DiD, 95% CI, n towns, pre-trend p, verdict, event study |
| GET | `/lgus/{psgc}/impacts` | this town's yearly affected families, damaged houses and DPWH flood-control completions (descriptive) |
| GET | `/lgus/{psgc}/impact-monitoring` | the LGU's 15 latest completed DPWH flood-control works with the modeled flood zone at each, and its boundary, flood zones and work locations as a print map (SVG paths) |
| GET | `/map/metrics` | metric list for the map switcher |
| GET | `/map/metrics/{metric}?year=` | value and 1–5 class (5 = most concern) per LGU, plus legend counts |
| GET | `/map/boundaries` | simplified municipal boundaries (TopoJSON) |
| GET | `/interventions` | cost quartiles by intervention type |
| GET | `/benchmarks?level=&area=` | comparison figures by level |
| GET | `/policy` | legal shares and thresholds (5% floor, at-floor band, 30% QRF, ...) with citations |
| GET | `/methodology` | rules, thresholds, formulas, limitations, sources |
