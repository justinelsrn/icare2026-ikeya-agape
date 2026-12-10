"""Typed access to the processed tables. Routes and domain code never touch DataStore keys directly."""

import math
from dataclasses import dataclass
from typing import Annotated, Any

import pandas as pd
from fastapi import Depends

from app.services.data_store import DataStore, get_data_store
from app.services.errors import NotFoundError


class LguNotFoundError(NotFoundError):
    def __init__(self, psgc: str) -> None:
        super().__init__(f"No city or municipality with PSGC {psgc}.")


def clean(value: Any) -> Any:
    """pandas NA/NaN -> None and numpy scalars -> Python, so values serialize as JSON."""
    if value is None or value is pd.NA:
        return None
    if hasattr(value, "item"):
        value = value.item()
    if isinstance(value, float) and math.isnan(value):
        return None
    return value


def row_to_dict(row: pd.Series) -> dict[str, Any]:
    return {key: clean(value) for key, value in row.items()}


@dataclass
class LguRepository:
    store: DataStore

    @property
    def lgus(self) -> pd.DataFrame:
        return self.store.table("lgus")

    @property
    def finance(self) -> pd.DataFrame:
        return self.store.table("lgu_finance")

    def get(self, psgc: str) -> dict[str, Any]:
        lgus = self.store.indexed("lgus", "psgc")
        if psgc not in lgus.index:
            raise LguNotFoundError(psgc)
        return row_to_dict(lgus.loc[psgc])

    def search(self, query: str | None, province: str | None, limit: int) -> pd.DataFrame:
        """Rank matches: PSGC prefix, then name prefix, then name contains, then province contains."""
        df = self.lgus
        if province:
            df = df[df["province"].str.casefold() == province.casefold()]
        q = (query or "").strip().casefold()
        if not q:
            return df.sort_values(["province", "name"]).head(limit)
        names, provinces = df["name"].str.casefold(), df["province"].str.casefold()
        rank = pd.Series(pd.NA, index=df.index, dtype="Int64")
        rank = rank.mask(provinces.str.contains(q, regex=False), 3)
        rank = rank.mask(names.str.contains(q, regex=False), 2)
        rank = rank.mask(names.str.startswith(q), 1)
        rank = rank.mask(df["psgc"].str.startswith(q), 0)
        hits = df.assign(_rank=rank).dropna(subset=["_rank"])
        return hits.sort_values(["_rank", "name", "province"]).head(limit)

    def finance_history(self, psgc: str) -> pd.DataFrame:
        return self.finance[self.finance["psgc"] == psgc].sort_values("fiscal_year")

    def finance_year(self, year: int) -> pd.DataFrame:
        return self.finance[self.finance["fiscal_year"] == year]

    def benchmarks(self, level: str, area: str | None) -> pd.DataFrame:
        df = self.store.table("finance_benchmarks")
        df = df[df["level"] == level]
        return df if area is None else df[df["area"] == area]

    def projects(self, psgc: str) -> pd.DataFrame:
        df = self.store.table("lgu_projects")
        return df[df["psgc"] == psgc]

    def all_projects(self) -> pd.DataFrame:
        return self.store.table("lgu_projects")

    def national_hazard(self, boundary_pcode: str | None) -> dict[str, Any] | None:
        """NOAH hazard shares for one LGU from hazard_by_lgu (every city/municipality); None if not built or not covered."""
        table = self.store.tables.get("hazard_by_lgu")
        if table is None or not boundary_pcode:
            return None
        indexed = self.store.indexed("hazard_by_lgu", "adm3_pcode")
        return row_to_dict(indexed.loc[boundary_pcode]) if boundary_pcode in indexed.index else None

    def intervention_costs(self) -> pd.DataFrame:
        return self.store.table("intervention_costs")

    def intervention_timeliness(self) -> pd.DataFrame:
        """Empty until the pipeline builds it, so /advise still answers (options then carry no timeliness)."""
        return self.store.tables.get("intervention_timeliness", pd.DataFrame())

    def impact_estimates(self) -> pd.DataFrame:
        return self.store.table("impact_estimates")

    def lgu_impacts(self, psgc: str) -> pd.DataFrame:
        df = self.store.table("lgu_impacts")
        return df[df["psgc"] == psgc].sort_values("year")

    def impact_monitoring_projects(self, psgc: str) -> pd.DataFrame:
        """Completed DPWH flood-control works in one LGU, newest first."""
        df = self.store.table("impact_monitoring_projects")
        return df[df["psgc"] == psgc]

    def impact_monitoring_map(self, psgc: str) -> dict[str, Any] | None:
        maps = self.store.indexed("impact_monitoring_maps", "psgc")
        return row_to_dict(maps.loc[psgc]) if psgc in maps.index else None

    def flood_map(self, psgc: str) -> dict[str, Any] | None:
        """Boundary and flood zones as GeoJSON strings; None outside Metro Manila."""
        maps = self.store.indexed("impact_monitoring_flood_maps", "psgc")
        return row_to_dict(maps.loc[psgc]) if psgc in maps.index else None

    @property
    def finance_years(self) -> list[int]:
        return sorted(int(y) for y in self.finance["fiscal_year"].unique())

    @property
    def latest_year(self) -> int:
        return int(self.finance["fiscal_year"].max())


def get_repository(store: Annotated[DataStore, Depends(get_data_store)]) -> LguRepository:
    return LguRepository(store)
