/* Project markers on the impact map: every type has its own colour and shape, the same on every LGU's map, so types
   can be told apart by colour-blind readers and in greyscale. Blues are left to the flood zones. The chart uses
   the same colours. */

export type MarkerStyle = { label: string; color: string; shape: string; ink?: string; order: number };

const OTHER_TYPE = "Other flood works";

// From the most common type in Metro Manila to the rarest.
export const MARKERS: MarkerStyle[] = [
  { label: "Flood mitigation structure", color: "#d95f02", shape: "M-5.5 0a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0-11 0z" }, // circle
  { label: "Drainage (new)", color: "#7b3fb0", shape: "M0-7 7 5.5H-7z" }, // triangle
  { label: "Drainage rehab/repair", color: "#e6a700", ink: "#1b2632", shape: "M0 7 7-5.5H-7z" }, // inverted triangle
  { label: "Slope protection", color: "#0a7a5c", shape: "M0-7.5 7.5 0 0 7.5-7.5 0z" }, // diamond
  { label: "Flood control rehab", color: "#d6408f", shape: "M-5.5-5.5h11v11h-11z" }, // square
  { label: "Revetment", color: "#7a5a00", shape: "M-2.5-7h5v4.5H7v5H2.5V7h-5V2.5H-7v-5h4.5z" }, // cross
  { label: "Dike", color: "#1aa08a", shape: "M0-8 2.1-2.9 7.6-2.5 3.4 1.1 4.7 6.5 0 3.6-4.7 6.5-3.4 1.1-7.6-2.5-2.1-2.9z" }, // star
  { label: OTHER_TYPE, color: "#5a6470", shape: "M-7-3.5h14v7h-14z" }, // bar
].map((marker, order) => ({ ...marker, order }));

const BY_TYPE = new Map(MARKERS.map((marker) => [marker.label, marker]));

export function markerFor(type: string): MarkerStyle {
  return BY_TYPE.get(type) ?? BY_TYPE.get(OTHER_TYPE)!;
}

/** Works per marker, in the fixed order; types without a marker of their own are added up as "other". */
export function countMarkers(works: { type: string; count: number }[]): { marker: MarkerStyle; count: number }[] {
  const counts = new Map<MarkerStyle, number>();
  for (const { type, count } of works) counts.set(markerFor(type), (counts.get(markerFor(type)) ?? 0) + count);
  return MARKERS.flatMap((marker) => (counts.has(marker) ? [{ marker, count: counts.get(marker)! }] : []));
}

export function MarkerSwatch({ marker, className }: { marker: MarkerStyle; className?: string }) {
  return (
    <svg viewBox="-8 -8 16 16" className={className} aria-hidden="true">
      <Marker marker={marker} />
    </svg>
  );
}

export function Marker({ marker, transform }: { marker: MarkerStyle; transform?: string }) {
  return <path d={marker.shape} transform={transform} fill={marker.color} stroke="#ffffff" strokeWidth="1.5" />;
}
