// Hex values mirrored from app/globals.css for places CSS variables can't reach
// (MapLibre paint expressions, SVG exported to print). Keep both in sync.

export type ScaleClass = 1 | 2 | 3 | 4 | 5;

export const SCALE_COLORS: Record<ScaleClass | "na", string> = {
  1: "#f5d29c",
  2: "#ffb162",
  3: "#e07f45",
  4: "#a35139",
  5: "#6b2e1f",
  na: "#c9c1b1",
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
  1: "#1b2632",
  2: "#1b2632",
  3: "#1b2632",
  4: "#eee9df",
  5: "#eee9df",
  na: "#1b2632",
};

export const HAZARD_COLORS = {
  flood: ["#bfe3ff", "#5aa9f0", "#1f5fbf"],
  landslide: ["#e9d3a6", "#c08a3e", "#7a4a1a"],
  surge: ["#ecc8f7", "#b46ad9", "#6e2c99"],
} as const;

/** Flood-control project points, one colour per intervention type. Cool hues so they read over the warm
    choropleth; slope protection keeps the landslide brown. Keys match the API's intervention_type. */
export const PROJECT_TYPE_COLORS: Record<string, string> = {
  "Flood mitigation structure": "#1f5fbf",
  "Flood control rehab": "#5aa9f0",
  Dike: "#0e7c86",
  Revetment: "#6e2c99",
  "Drainage (new)": "#2e8b57",
  "Drainage rehab/repair": "#8cc08f",
  "Slope protection": "#7a4a1a",
};
export const PROJECT_OTHER_COLOR = "#5a6470";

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
// Each threshold is where the next unit down would round up to 1,000, so ₱999.96M reads "₱1.0B", not "₱1000.0M".
const PHP_UNITS = [
  { threshold: 999.95e6, divisor: 1e9, suffix: "B", decimals: 1 },
  { threshold: 999.5e3, divisor: 1e6, suffix: "M", decimals: 1 },
  { threshold: 999.5, divisor: 1e3, suffix: "K", decimals: 0 },
];

export function compactPHP(n: number): string {
  const unit = PHP_UNITS.find((u) => Math.abs(n) >= u.threshold);
  return unit ? `₱${(n / unit.divisor).toFixed(unit.decimals)}${unit.suffix}` : `₱${n.toFixed(0)}`;
}

export const pct = (n: number, digits = 1) => `${n.toFixed(digits)}%`;
