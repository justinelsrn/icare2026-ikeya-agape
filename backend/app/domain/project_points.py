"""GeoJSON points for the flood-control project map layer."""

from typing import Any

import pandas as pd

COORD_DECIMALS = 5  # ~1 m, enough for a map pin and keeps the payload small


def project_feature_collection(projects: pd.DataFrame) -> dict[str, Any]:
    """One point per located project, keeping only the fields the map popup shows."""
    rows = projects.dropna(subset=["latitude", "longitude"])
    features = [
        {
            "type": "Feature",
            "geometry": {
                "type": "Point",
                "coordinates": [round(float(r.longitude), COORD_DECIMALS), round(float(r.latitude), COORD_DECIMALS)],
            },
            "properties": {
                "psgc": r.psgc,
                "contract_id": r.contract_id if pd.notna(r.contract_id) else None,
                "type": r.intervention_type,
                "work": r.typeof_work if pd.notna(r.typeof_work) else None,
                "year": int(r.infra_year) if pd.notna(r.infra_year) else None,
                "cost": round(float(r.cost)) if pd.notna(r.cost) else None,
                "completed": str(r.completion_date_actual)[:10] if pd.notna(r.completion_date_actual) else None,
            },
        }
        for r in rows.itertuples(index=False)
    ]
    return {"type": "FeatureCollection", "features": features}
