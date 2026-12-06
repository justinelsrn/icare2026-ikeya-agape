"""BLGF (province, LGU name) -> 10-digit PSGC crosswalk.

The PSGC master list is the 1,634 cities and municipalities in the vulnerability table (PSA 2020 census
lookup). Matching order: same province -> alias provinces -> name alone when it is unique nationwide.
"""

from dataclasses import dataclass

import pandas as pd

from .names import normalize_name, normalize_province, province_candidates


@dataclass(frozen=True)
class PsgcIndex:
    by_province_and_name: dict[tuple[str, str], str]
    by_unique_name: dict[str, str]

    @classmethod
    def from_master(cls, master: pd.DataFrame) -> "PsgcIndex":
        keys = pd.DataFrame(
            {
                "pk": master["province"].map(normalize_province),
                "k": master["name"].map(normalize_name),
                "psgc": master["psgc"],
            }
        )
        unique_names = keys[~keys["k"].duplicated(keep=False)]
        return cls(
            by_province_and_name=dict(zip(zip(keys["pk"], keys["k"]), keys["psgc"])),
            by_unique_name=dict(zip(unique_names["k"], unique_names["psgc"])),
        )

    def match(self, province: str, name: str) -> tuple[str | None, str]:
        """Return (psgc, method). Method is kept in the crosswalk so odd matches can be audited."""
        pk, k = normalize_province(province), normalize_name(name)
        for candidate in province_candidates(pk):
            psgc = self.by_province_and_name.get((candidate, k))
            if psgc:
                return psgc, "province+name" if candidate == pk else "province alias+name"
        psgc = self.by_unique_name.get(k)
        return (psgc, "unique name") if psgc else (None, "unmatched")


def build_crosswalk(blgf_rows: pd.DataFrame, index: PsgcIndex) -> pd.DataFrame:
    """One row per distinct BLGF (PROVINCE, LGU NAME) spelling found in any year."""
    keys = blgf_rows[["REGION", "PROVINCE", "LGU NAME"]].drop_duplicates().reset_index(drop=True)
    matches = [index.match(p, n) for p, n in zip(keys["PROVINCE"], keys["LGU NAME"])]
    keys["psgc"] = [psgc for psgc, _ in matches]
    keys["match_method"] = [method for _, method in matches]
    return keys.rename(columns={"REGION": "blgf_region", "PROVINCE": "blgf_province", "LGU NAME": "blgf_lgu_name"})
