"""Peso and percent formatting for plain-language sentences (₱1.2M / ₱340K)."""


def peso(amount: float | None) -> str:
    if amount is None:
        return "n/a"
    sign = "-" if amount < 0 else ""
    value = abs(amount)
    if value >= 1e9:
        return f"{sign}₱{value / 1e9:.2f}B"
    if value >= 1e6:
        return f"{sign}₱{value / 1e6:.1f}M"
    if value >= 1e3:
        return f"{sign}₱{value / 1e3:.0f}K"
    return f"{sign}₱{value:,.0f}"


def pct(value: float | None, digits: int = 1) -> str:
    return "n/a" if value is None else f"{value:.{digits}f}%"
