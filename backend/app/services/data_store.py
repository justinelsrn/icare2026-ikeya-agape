"""In-memory store for the processed tables.

All tables are small (a few thousand LGU rows), so they are loaded once at startup and
served from memory. Routes receive the store through `get_data_store`, which keeps them
easy to test with a fake store.
"""

from dataclasses import dataclass, field
from pathlib import Path

import pandas as pd
from fastapi import Request

SUPPORTED_SUFFIXES = (".parquet", ".csv")


@dataclass
class DataStore:
    data_dir: Path
    tables: dict[str, pd.DataFrame] = field(default_factory=dict)

    def load(self) -> "DataStore":
        """Load every parquet/CSV file in `data_dir`, keyed by file stem. Parquet wins over CSV."""
        if not self.data_dir.exists():
            return self
        for suffix in reversed(SUPPORTED_SUFFIXES):
            for path in sorted(self.data_dir.glob(f"*{suffix}")):
                reader = pd.read_parquet if suffix == ".parquet" else pd.read_csv
                self.tables[path.stem] = reader(path)
        return self

    def table(self, name: str) -> pd.DataFrame:
        try:
            return self.tables[name]
        except KeyError as exc:
            raise LookupError(f"Table '{name}' is not loaded; run the ETL to build it.") from exc

    @property
    def table_names(self) -> list[str]:
        return sorted(self.tables)


def get_data_store(request: Request) -> DataStore:
    return request.app.state.data_store
