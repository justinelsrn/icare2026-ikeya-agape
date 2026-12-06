// Hex values mirrored from app/globals.css for places CSS variables can't reach
// (MapLibre paint expressions, SVG exported to print). Keep both in sync.

export type ScaleClass = 1 | 2 | 3 | 4 | 5;

export const SCALE_COLORS: Record<ScaleClass | "na", string> = {
  1: "#e3d3ad",
  2: "#f2b635",
  3: "#eb8a23",
  4: "#e45c10",
  5: "#9e3f09",
  na: "#c9cdbd",
};

export const SCALE_LABELS: Record<ScaleClass, string> = {
  1: "Very low",
  2: "Low",
  3: "Moderate",
  4: "High",
  5: "Very high",
};

/** Text colour that stays readable on each scale fill (WCAG AA checked). */
export const SCALE_TEXT: Record<ScaleClass | "na", string> = {
  1: "#223300",
  2: "#223300",
  3: "#f6f4f1",
  4: "#f6f4f1",
  5: "#f6f4f1",
  na: "#223300",
};

export const HAZARD_COLORS = {
  flood: ["#bfe3ff", "#5aa9f0", "#1f5fbf"],
  landslide: ["#e9d3a6", "#c08a3e", "#7a4a1a"],
  surge: ["#ecc8f7", "#b46ad9", "#6e2c99"],
} as const;

export type Status = "pass" | "near" | "below" | "info";

export const STATUS_LABELS: Record<Status, string> = {
  pass: "Meets rule",
  near: "Near threshold",
  below: "Below rule",
  info: "For review",
};

export function toScaleClass(value: number | null | undefined): ScaleClass | "na" {
  if (value == null || Number.isNaN(value)) return "na";
  const c = Math.min(5, Math.max(1, Math.round(value)));
  return c as ScaleClass;
}

/** MapLibre fill-color expression for a numeric 1–5 class property. */
export function scaleFillExpression(property: string) {
  return [
    "case",
    ["==", ["get", property], null],
    SCALE_COLORS.na,
    [
      "step",
      ["get", property],
      SCALE_COLORS[1],
      1.5,
      SCALE_COLORS[2],
      2.5,
      SCALE_COLORS[3],
      3.5,
      SCALE_COLORS[4],
      4.5,
      SCALE_COLORS[5],
    ],
  ] as const;
}

export const PHP = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
});

/** ₱1.2M / ₱340K style for tight spaces. */
export function compactPHP(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1e9) return `₱${(n / 1e9).toFixed(1)}B`;
  if (abs >= 1e6) return `₱${(n / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `₱${(n / 1e3).toFixed(0)}K`;
  return `₱${n.toFixed(0)}`;
}

export const pct = (n: number, digits = 1) => `${n.toFixed(digits)}%`;
