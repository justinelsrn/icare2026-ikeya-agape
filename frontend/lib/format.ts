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

/** Signed score, e.g. "+2.9" / "-3.6". */
export function formatSigned(value: number | null | undefined, digits = 1): string {
  return value == null ? MISSING : `${value > 0 ? "+" : ""}${value.toFixed(digits)}`;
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
