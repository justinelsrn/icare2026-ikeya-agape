"""In-memory store for the processed tables.

All tables are small (a few thousand LGU rows), so they are loaded once at startup and
served from memory. Routes receive the store through `get_data_store`, which keeps them
easy to test with a fake store.
"""

from dataclasses import dataclass, field
from pathlib import Path

import pandas as pd
from fastapi import Request

from app.services.errors import DataNotLoadedError

SUPPORTED_SUFFIXES = (".parquet", ".csv")


@dataclass
class DataStore:
    data_dir: Path
    tables: dict[str, pd.DataFrame] = field(default_factory=dict)
    _indexed: dict[tuple[str, str], pd.DataFrame] = field(default_factory=dict, repr=False)

    def load(self) -> "DataStore":
        """Load every parquet/CSV file in `data_dir`, keyed by file stem. Parquet wins over CSV."""
        if not self.data_dir.exists():
            return self
        for suffix in reversed(SUPPORTED_SUFFIXES):
            for path in sorted(self.data_dir.glob(f"*{suffix}")):
                reader = pd.read_parquet if suffix == ".parquet" else pd.read_csv
                self.tables[path.stem] = reader(path)
        self._indexed.clear()
        return self

    def table(self, name: str) -> pd.DataFrame:
        try:
            return self.tables[name]
        except KeyError as exc:
            raise DataNotLoadedError(f"Table '{name}' is not loaded; run the pipeline to build it.") from exc

    def indexed(self, name: str, key: str) -> pd.DataFrame:
        """The table indexed by `key`, built once and cached (tables never change after startup)."""
        cache_key = (name, key)
        if cache_key not in self._indexed:
            self._indexed[cache_key] = self.table(name).set_index(key, drop=False).sort_index()
        return self._indexed[cache_key]

    def file(self, filename: str) -> Path:
        """Path of a non-tabular output (e.g. boundaries.topojson); raises if it was not built."""
        path = self.data_dir / filename
        if not path.is_file():
            raise DataNotLoadedError(f"'{filename}' is missing; run the pipeline to build it.")
        return path

    @property
    def table_names(self) -> list[str]:
        return sorted(self.tables)


def get_data_store(request: Request) -> DataStore:
    return request.app.state.data_store
