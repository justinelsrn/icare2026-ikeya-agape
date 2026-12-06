# Backend (FastAPI)

```
app/
  main.py            app factory, CORS, lifespan (loads data once)
  core/config.py     settings from env vars (prefix DSS_)
  api/router.py      registers feature routers
  api/routes/        one module per feature (health now; monitor, evaluate, advise... in P2)
  schemas/           pydantic response/request models
  services/          data access and business logic (no FastAPI imports except dependencies)
data/processed/      tables built by the pipeline, loaded at startup (gitignored; run the pipeline)
data/reference/      vulnerability, NCR hazard and exposure inputs built earlier (NOAH-derived: ODbL)
pipeline/            offline ETL: python -m pipeline.run (see pipeline/README.md)
```

Run from this folder with the root `.venv` active: `uvicorn app.main:app --reload --port 8000`. See the root README for setup.
