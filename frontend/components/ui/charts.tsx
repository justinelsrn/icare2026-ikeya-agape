import { compactPHP } from "@/lib/design/tokens";

/* Dependency-free SVG charts. Swap for a chart library later if needed. */

export type RadarSeries = { label: string; values: number[]; color: string; dashed?: boolean };

/** Radar for 1–5 indicator scores. The first series is drawn filled (the selected LGU). */
export function RadarChart({
  axes,
  series,
  size = 280,
  max = 5,
}: {
  axes: string[];
  series: RadarSeries[];
  size?: number;
  max?: number;
}) {
  const pad = 56;
  const r = size / 2;
  const cx = r + pad;
  const cy = r + pad;
  const n = axes.length;
  const pt = (i: number, v: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const rr = (Math.max(0, v) / max) * r;
    return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)] as const;
  };
  const ring = (lvl: number) => axes.map((_, i) => pt(i, lvl).join(",")).join(" ");
  return (
    <figure>
      <svg viewBox={`0 0 ${size + pad * 2} ${size + pad * 2}`} className="w-full" role="img" aria-label="Radar chart of indicator scores">
        {[1, 2, 3, 4, 5].map((l) => (
          <polygon key={l} points={ring(l)} fill="none" stroke="var(--border)" strokeWidth={1} />
        ))}
        {axes.map((a, i) => {
          const [x, y] = pt(i, max);
          const [lx, ly] = pt(i, max + 0.9);
          return (
            <g key={a}>
              <line x1={cx} y1={cy} x2={x} y2={y} stroke="var(--border)" />
              <text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fontSize={12} fill="var(--text-muted)">
                {a}
              </text>
            </g>
          );
        })}
        {series
          .slice()
          .reverse()
          .map((s, idx) => {
            const first = idx === series.length - 1;
            return (
              <polygon
                key={s.label}
                points={s.values.map((v, i) => pt(i, v).join(",")).join(" ")}
                fill={first ? s.color : "none"}
                fillOpacity={first ? 0.18 : 0}
                stroke={s.color}
                strokeWidth={first ? 2 : 1.5}
                strokeDasharray={s.dashed ? "4 4" : undefined}
              />
            );
          })}
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-3 text-xs text-text-muted">
        {series.map((s) => (
          <span key={s.label} className="inline-flex items-center gap-1.5">
            <svg width="18" height="6" aria-hidden>
              <line x1="0" y1="3" x2="18" y2="3" stroke={s.color} strokeWidth={2} strokeDasharray={s.dashed ? "4 3" : undefined} />
            </svg>
            {s.label}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}

/** Appropriated vs spent over time (bars = appropriated, line = spent). */
export function TrendChart({
  data,
  height = 200,
}: {
  data: Array<{ year: number; appropriated: number; spent: number }>;
  height?: number;
}) {
  const w = 560;
  const padL = 56;
  const padB = 24;
  const padT = 12;
  const max = Math.max(1, ...data.map((d) => Math.max(d.appropriated, d.spent))) * 1.1;
  const bw = (w - padL) / data.length;
  const y = (v: number) => padT + (1 - v / max) * (height - padB - padT);
  const ticks = [0, 0.5, 1].map((t) => t * max);
  return (
    <figure>
      <svg viewBox={`0 0 ${w} ${height}`} className="w-full" role="img" aria-label="Disaster fund appropriated versus spent by year">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={w} y1={y(t)} y2={y(t)} stroke="var(--border)" />
            <text x={padL - 6} y={y(t)} textAnchor="end" dominantBaseline="middle" fontSize={11} fill="var(--text-faint)">
              {compactPHP(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => (
          <g key={d.year}>
            <rect
              x={padL + i * bw + bw * 0.2}
              y={y(d.appropriated)}
              width={bw * 0.6}
              height={y(0) - y(d.appropriated)}
              fill="var(--series-appropriated)"
              rx={2}
            >
              <title>{`${d.year}: appropriated ${compactPHP(d.appropriated)}, spent ${compactPHP(d.spent)} (${d.appropriated ? Math.round((d.spent / d.appropriated) * 100) : 0}%)`}</title>
            </rect>
            <text x={padL + i * bw + bw / 2} y={height - 6} textAnchor="middle" fontSize={11} fill="var(--text-faint)">
              {d.year}
            </text>
          </g>
        ))}
        <polyline
          points={data.map((d, i) => `${padL + i * bw + bw / 2},${y(d.spent)}`).join(" ")}
          fill="none"
          stroke="var(--series-spent)"
          strokeWidth={2.5}
        />
        {data.map((d, i) => (
          <circle key={d.year} cx={padL + i * bw + bw / 2} cy={y(d.spent)} r={3.5} fill="var(--series-spent)" />
        ))}
      </svg>
      <figcaption className="mt-1 flex gap-4 text-xs text-text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[var(--series-appropriated)]" aria-hidden /> Appropriated
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-[var(--series-spent)]" aria-hidden /> Spent
        </span>
      </figcaption>
    </figure>
  );
}

/** Small event-study chart: effect by year relative to project completion, with CI band. */
export function EventStudyMini({
  points,
}: {
  points: Array<{ t: number; est: number; lo: number; hi: number }>;
}) {
  const w = 260;
  const h = 110;
  const pad = 18;
  const ts = points.map((p) => p.t);
  const minT = Math.min(...ts);
  const maxT = Math.max(...ts);
  const lim = Math.max(0.1, ...points.map((p) => Math.max(Math.abs(p.lo), Math.abs(p.hi))));
  const x = (t: number) => pad + ((t - minT) / Math.max(1, maxT - minT)) * (w - 2 * pad);
  const y = (v: number) => h / 2 - (v / lim) * (h / 2 - pad);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label="Change in affected families before and after completion">
      <line x1={pad} x2={w - pad} y1={y(0)} y2={y(0)} stroke="var(--border-strong)" />
      <line x1={x(0)} x2={x(0)} y1={pad / 2} y2={h - pad / 2} stroke="var(--border-strong)" strokeDasharray="3 3" />
      <text x={x(0) + 4} y={pad} fontSize={10} fill="var(--text-faint)">
        completed
      </text>
      {points.map((p) => (
        <g key={p.t}>
          <line x1={x(p.t)} x2={x(p.t)} y1={y(p.lo)} y2={y(p.hi)} stroke="var(--text-muted)" />
          <circle cx={x(p.t)} cy={y(p.est)} r={3} fill="var(--accent)" />
        </g>
      ))}
    </svg>
  );
}
