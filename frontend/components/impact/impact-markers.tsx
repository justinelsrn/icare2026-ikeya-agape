/* Project markers on the impact map: every type has its own colour and shape, the same on every LGU's map, so types
   can be told apart by colour-blind readers and in greyscale. Blues are left to the flood zones. */

type MarkerStyle = { label: string; color: string; shape: string; order: number };

const OTHER_TYPE = "Other flood works";

// From the most common type in Metro Manila to the rarest.
const MARKERS: MarkerStyle[] = [
  { label: "Flood mitigation structure", color: "#d1480f", shape: "M-5.5 0a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0-11 0z" }, // circle
  { label: "Drainage (new)", color: "#117733", shape: "M0-7 7 5.5H-7z" }, // triangle
  { label: "Drainage rehab/repair", color: "#e6a700", shape: "M0 7 7-5.5H-7z" }, // inverted triangle
  { label: "Slope protection", color: "#1b2632", shape: "M0-7.5 7.5 0 0 7.5-7.5 0z" }, // diamond
  { label: "Flood control rehab", color: "#aa3377", shape: "M-5.5-5.5h11v11h-11z" }, // square
  { label: "Revetment", color: "#5b2a86", shape: "M-2.5-7h5v4.5H7v5H2.5V7h-5V2.5H-7v-5h4.5z" }, // cross
  { label: "Dike", color: "#7a4a1a", shape: "M0-8 2.1-2.9 7.6-2.5 3.4 1.1 4.7 6.5 0 3.6-4.7 6.5-3.4 1.1-7.6-2.5-2.1-2.9z" }, // star
  { label: OTHER_TYPE, color: "#5a6470", shape: "M-7-3.5h14v7h-14z" }, // bar
].map((marker, order) => ({ ...marker, order }));

const BY_TYPE = new Map(MARKERS.map((marker) => [marker.label, marker]));

export function markerFor(type: string): MarkerStyle {
  return BY_TYPE.get(type) ?? BY_TYPE.get(OTHER_TYPE)!;
}

/** The markers used by `types`, in the fixed order, with how many works each stands for. */
export function countMarkers(types: string[]): { marker: MarkerStyle; count: number }[] {
  const counts = new Map<MarkerStyle, number>();
  for (const type of types) counts.set(markerFor(type), (counts.get(markerFor(type)) ?? 0) + 1);
  return MARKERS.flatMap((marker) => (counts.has(marker) ? [{ marker, count: counts.get(marker)! }] : []));
}

export function Marker({ marker, transform }: { marker: MarkerStyle; transform?: string }) {
  return <path d={marker.shape} transform={transform} fill={marker.color} stroke="#ffffff" strokeWidth="1.5" />;
}
