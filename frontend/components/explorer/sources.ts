import type { Source } from "@/lib/api/types";

/** API source -> SourceCaption entry (hackathon rule: cite the data on every chart and map). */
export function toSourceCaption(source: Source) {
  return { label: source.name, href: source.url ?? undefined, license: source.license ?? undefined };
}
