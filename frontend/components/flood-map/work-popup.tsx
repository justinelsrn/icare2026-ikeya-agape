import { dateFormat, FLOOD_ZONE_LABELS } from "@/components/impact/impact-table";
import type { MappedWork } from "@/lib/api/types";
import { formatPHP, MISSING } from "@/lib/format";

function WorkFacts({ work }: { work: MappedWork }) {
  const facts = [
    ["Program year", work.program_year ?? MISSING],
    ["Cost", formatPHP(work.cost)],
    ["Completed", dateFormat.format(new Date(work.completed))],
    ["Flood level", work.flood_zone ? FLOOD_ZONE_LABELS[work.flood_zone] : "Unknown"],
    ["Contract ID", work.contract_id],
  ];
  return (
    <li>
      <p className="font-semibold">{work.type}</p>
      <dl className="mt-0.5 grid grid-cols-[auto_1fr] gap-x-3 text-text-muted">
        {facts.map(([term, value]) => (
          <div key={term} className="contents">
            <dt className="text-text-faint">{term}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

/** The works under a clicked point; several contracts often share one location. */
export function WorkPopup({ works }: { works: MappedWork[] }) {
  return (
    <div className="max-h-64 min-w-52 overflow-y-auto font-sans text-xs text-text">
      {works.length > 1 ? <p className="mb-1.5 text-text-muted">{works.length} works here</p> : null}
      <ul className="space-y-2.5">
        {works.map((work) => (
          <WorkFacts key={work.contract_id} work={work} />
        ))}
      </ul>
    </div>
  );
}
