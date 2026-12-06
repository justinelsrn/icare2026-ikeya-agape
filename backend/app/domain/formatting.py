"""Peso and percent formatting for plain-language sentences (₱1.2M / ₱340K)."""


# (threshold, divisor, suffix, decimals), largest first. Each threshold is where the next unit down would round
# up to 1,000, so ₱999.96M reads "₱1.00B" rather than "₱1000.0M".
PESO_UNITS = ((999.95e6, 1e9, "B", 2), (999_500, 1e6, "M", 1), (999.5, 1e3, "K", 0))


def peso(amount: float | None) -> str:
    if amount is None:
        return "n/a"
    sign = "-" if amount < 0 else ""
    value = abs(amount)
    for threshold, divisor, suffix, decimals in PESO_UNITS:
        if value >= threshold:
            return f"{sign}₱{value / divisor:.{decimals}f}{suffix}"
    return f"{sign}₱{value:,.0f}"


def pct(value: float | None, digits: int = 1) -> str:
    return "n/a" if value is None else f"{value:.{digits}f}%"
