/* Null-safe number formatting for panels. Missing values always render as "—". */

import { compactPHP, PHP } from "@/lib/design/tokens";

export const MISSING = "—";

const integer = new Intl.NumberFormat("en-PH", { maximumFractionDigits: 0 });

export function formatPHP(value: number | null | undefined): string {
  return value == null ? MISSING : compactPHP(value);
}

/** Full peso amount for the printed advisory, e.g. "₱1,065,770,783". */
export function formatPHPFull(value: number | null | undefined): string {
  return value == null ? MISSING : PHP.format(value);
}

export function formatPct(value: number | null | undefined, digits = 1): string {
  return value == null ? MISSING : `${value.toFixed(digits)}%`;
}

const compactCount = new Intl.NumberFormat("en-PH", { notation: "compact", maximumFractionDigits: 1 });

/** Counts in tight spaces, e.g. "12.3K" families. */
export function formatCount(value: number | null | undefined): string {
  return value == null ? MISSING : compactCount.format(value);
}

export function formatInteger(value: number | null | undefined): string {
  return value == null ? MISSING : integer.format(Math.round(value));
}

/** An indicator value with its unit as sent by the API ("%", "% of land", "persons", "PHP", "per 100"). */
export function formatWithUnit(value: number | null | undefined, unit: string | null): string {
  if (value == null) return MISSING;
  if (!unit) return value.toFixed(1);
  if (unit === "PHP") return compactPHP(value);
  if (unit === "persons") return `${formatInteger(value)} persons`;
  if (unit.startsWith("%")) return `${value.toFixed(1)}${unit}`;
  return `${value.toFixed(1)} ${unit}`;
}

/**
 * Class text for a Metro Manila LGU, e.g. "1 nationally · 3 within Metro Manila": all 17 are class 1 nationally,
 * so the national class alone hides their differences. Undefined elsewhere (no class within the region).
 */
export function formatRegionalClass(national: number | null, withinRegion: number | null | undefined): string | undefined {
  if (withinRegion == null) return undefined;
  return `${national ?? MISSING} nationally · ${withinRegion} within Metro Manila`;
}
