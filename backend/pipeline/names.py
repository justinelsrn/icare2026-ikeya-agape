"""Name normalization for joining BLGF tables (no PSGC codes) to the PSGC master list."""

import re

# Encoding damage in the 2019 BLGF files: "Ñ" became "ãƒâ€˜" or "ã‘" (any case).
_MOJIBAKE_ENYE = re.compile(r"ã(?:ƒâ€˜|‘)", re.IGNORECASE)

# Spelling differences and renamed LGUs, after normalization (BLGF -> PSGC master).
NAME_ALIASES = {
    "BALIUAG": "BALIWAG",
    "PILILLA": "PILILIA",
    "ROSELLERLIM": "ROSELLERTLIM",
    "OZAMIZ": "OZAMIS",
    "KORONDAL": "KORONADAL",
    "LAVESARES": "LAVEZARES",
    "CORDOBA": "CORDOVA",
    "BUMBARAN": "AMAIMANABILANG",
    "VINCENZOSAGUN": "VINCENZOASAGUN",
    "SHARIFFSAYDONAMUSTAHPA": "SHARIFFSAYDONAMUSTAPHA",
    "DATUMONTAWAL": "PAGAGAWAN",
    "SANPOLICARPIO": "SANPOLICARPO",
}

# Old or informal BLGF province names -> PSGC province(s) to search, in order.
PROVINCE_ALIASES = {
    "WESTERNSAMAR": ["SAMAR"],
    "COMPOSTELAVALLEY": ["DAVAODEORO"],
    "NORTHCOTABATO": ["COTABATO"],
    "MAGUINDANAO": ["MAGUINDANAODELNORTE", "MAGUINDANAODELSUR"],
    "BASILAN": ["BASILAN", "ZAMBOANGASIBUGAY"],  # PSA files Isabela City under Zamboanga Sibugay's code block
    "METROMANILA": ["NCRMANILAFIRSTDISTRICT", "NCRSECONDDISTRICT", "NCRTHIRDDISTRICT", "NCRFOURTHDISTRICT"],
}


def normalize_name(value: object) -> str:
    """Uppercase, drop parentheses, 'City of'/'City', abbreviations and punctuation."""
    text = _MOJIBAKE_ENYE.sub("n", str(value)).upper()
    text = re.sub(r"\(.*?\)", "", text).replace("Ñ", "N")
    text = re.sub(r"\bCITY OF\b|\bCITY\b", "", text)
    text = re.sub(r"\bSTO\.?\s", "SANTO ", text)
    text = re.sub(r"\bGEN\.?\s", "GENERAL ", text)
    text = re.sub(r"\bPRES\.?\s", "PRESIDENT ", text)
    text = re.sub(r"[^A-Z0-9]", "", text)
    return NAME_ALIASES.get(text, text)


def normalize_province(value: object) -> str:
    """Drop parentheses ('Western Samar (Samar)', PSA's '(Not a Province)') and 'City of' in NCR district names."""
    text = re.sub(r"\(.*?\)", "", str(value))
    text = re.sub(r"\bCITY OF\b", "", text.upper())
    return re.sub(r"[^A-Z0-9]", "", text)


def province_candidates(normalized_province: str) -> list[str]:
    return PROVINCE_ALIASES.get(normalized_province, [normalized_province])
