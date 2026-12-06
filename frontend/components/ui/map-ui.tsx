"use client";

import { useMemo, useState } from "react";
import { SCALE_COLORS, SCALE_LABELS, type ScaleClass } from "@/lib/design/tokens";
import { Command as CommandPrimitive } from "cmdk";
import { Command, CommandEmpty, CommandItem, CommandList } from "@/components/shadcn/command";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/shadcn/popover";
import { Icon, IconButton, ScoreBadge, cn } from "./primitives";

/* ---------- Map legend with class counts ---------- */
export function MapLegend({
  title,
  counts,
  note,
}: {
  title: string;
  counts: Partial<Record<ScaleClass | "na", number>>;
  note?: string;
}) {
  const rows: Array<ScaleClass | "na"> = [1, 2, 3, 4, 5, "na"];
  return (
    <div className="glass w-60 rounded-[var(--radius-lg)] p-3.5">
      <p className="mb-2 text-2xs font-semibold uppercase tracking-wider text-text-muted">{title}</p>
      <ul className="space-y-1">
        {rows.map((c) => (
          <li key={c} className="flex items-center justify-between text-xs text-text">
            <span className="inline-flex items-center gap-2">
              <span
                className={cn("h-3 w-3 rounded-sm", c === "na" && "bg-[repeating-linear-gradient(45deg,#b5bca6_0_2px,#e5ecd7_2px_4px)]")}
                style={c === "na" ? undefined : { background: SCALE_COLORS[c], boxShadow: "inset 0 0 0 1px var(--scale-outline)" }}
                aria-hidden
              />
              {c === "na" ? "Not assessed" : `${c} ${SCALE_LABELS[c]}`}
            </span>
            <span className="num text-text-muted">{counts[c] ?? 0}</span>
          </li>
        ))}
      </ul>
      {note ? <p className="mt-2 text-2xs text-text-faint">{note}</p> : null}
    </div>
  );
}

/* ---------- Map controls (zoom, reset, layer toggle) ---------- */
export function MapControls({
  onZoomIn,
  onZoomOut,
  onReset,
  onToggleLayers,
  layersOpen,
}: {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
  onToggleLayers: () => void;
  layersOpen: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <IconButton icon="plus" label="Zoom in" onClick={onZoomIn} className="glass" />
      <IconButton icon="minus" label="Zoom out" onClick={onZoomOut} className="glass" />
      <IconButton icon="reset" label="Reset view" onClick={onReset} className="glass" />
      <IconButton
        icon="layers"
        label="Hazard layers"
        aria-pressed={layersOpen}
        onClick={onToggleLayers}
        className={cn("glass", layersOpen && "text-accent ring-2 ring-accent")}
      />
    </div>
  );
}

/* ---------- Hazard layer toggles ---------- */
export type HazardLayer = "flood" | "landslide" | "surge";
export function HazardLayerToggles({
  active,
  onChange,
  colors,
}: {
  active: HazardLayer[];
  onChange: (next: HazardLayer[]) => void;
  colors: Record<HazardLayer, readonly string[]>;
}) {
  const items: Array<{ id: HazardLayer; label: string; levels: string[] }> = [
    { id: "flood", label: "Flood", levels: ["Low", "Medium", "High"] },
    { id: "landslide", label: "Landslide", levels: ["Low", "Medium", "High"] },
    { id: "surge", label: "Storm surge (SSA 4)", levels: ["Low", "Medium", "High"] },
  ];
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 text-2xs font-semibold uppercase tracking-wider text-text-muted">NOAH hazard layers</legend>
      {items.map((it) => {
        const on = active.includes(it.id);
        return (
          <label key={it.id} className="flex cursor-pointer items-start gap-2 text-sm text-text">
            <input
              type="checkbox"
              className="mt-1 accent-[var(--accent)]"
              checked={on}
              onChange={() => onChange(on ? active.filter((a) => a !== it.id) : [...active, it.id])}
            />
            <span>
              {it.label}
              <span className="mt-0.5 flex gap-2 text-2xs text-text-faint">
                {it.levels.map((l, i) => (
                  <span key={l} className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-sm" style={{ background: colors[it.id][i] }} aria-hidden />
                    {l}
                  </span>
                ))}
              </span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

/* ---------- Hover tooltip ---------- */
export function MapTooltip({ name, province, value, label }: { name: string; province: string; value: number | null; label: string }) {
  return (
    <div className="glass pointer-events-none rounded-[var(--radius-lg)] px-3.5 py-2.5">
      <p className="text-sm font-semibold text-text">{name}</p>
      <p className="text-2xs text-text-muted">{province}</p>
      <div className="mt-1.5">
        <ScoreBadge label={label} value={value} />
      </div>
    </div>
  );
}

/* ---------- LGU search (name, province or PSGC) ----------
   Built on shadcn Popover + Command (cmdk) for combobox keyboard support: arrow keys, Enter, Escape,
   and correct ARIA roles. We filter ourselves (shouldFilter={false}) so 1,600 LGUs stay fast and the
   PSGC code matches by prefix. */
export type LguOption = { psgc: string; name: string; province: string; region: string };

const MIN_QUERY_LENGTH = 2;
const MAX_RESULTS = 8;

function matchLgus(options: LguOption[], query: string): LguOption[] {
  const q = query.trim().toLowerCase();
  if (q.length < MIN_QUERY_LENGTH) return [];
  return options
    .filter((o) => o.name.toLowerCase().includes(q) || o.province.toLowerCase().includes(q) || o.psgc.startsWith(q))
    .slice(0, MAX_RESULTS);
}

export function LguSearch({
  options,
  onSelect,
  placeholder = "Search city, municipality or PSGC code",
}: {
  options: LguOption[];
  onSelect: (o: LguOption) => void;
  placeholder?: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const results = useMemo(() => matchLgus(options, query), [options, query]);
  const showList = open && query.trim().length >= MIN_QUERY_LENGTH;

  return (
    <Command label="Search LGU" shouldFilter={false} className="h-auto overflow-visible bg-transparent">
      <Popover open={showList} onOpenChange={setOpen}>
        <PopoverAnchor asChild>
          <div className="glass flex h-11 items-center gap-2 rounded-full px-4 text-text-muted focus-within:ring-2 focus-within:ring-accent">
            <Icon name="search" />
            <CommandPrimitive.Input
              value={query}
              onValueChange={(v) => {
                setQuery(v);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
              placeholder={placeholder}
              className="w-full bg-transparent text-sm text-text outline-hidden placeholder:text-text-faint"
            />
          </div>
        </PopoverAnchor>
        <PopoverContent
          align="start"
          sideOffset={8}
          // Keep focus in the input while the list is open, so typing continues.
          onOpenAutoFocus={(e) => e.preventDefault()}
          className="glass w-(--radix-popover-trigger-width) rounded-[var(--radius-lg)] p-1"
        >
          <CommandList>
            <CommandEmpty className="py-4 text-center text-sm text-text-muted">No LGU matches “{query.trim()}”.</CommandEmpty>
            {results.map((o) => (
              <CommandItem
                key={o.psgc}
                value={o.psgc}
                onSelect={() => {
                  onSelect(o);
                  setQuery(o.name);
                  setOpen(false);
                }}
                className="justify-between gap-3 rounded-[var(--radius-md)] px-3 py-2"
              >
                <span className="text-sm text-text">{o.name}</span>
                <span className="text-2xs text-text-faint">
                  {o.province} · <span className="num">{o.psgc}</span>
                </span>
              </CommandItem>
            ))}
          </CommandList>
        </PopoverContent>
      </Popover>
    </Command>
  );
}

/* ---------- LGU header with score badges ---------- */
export function LguHeader({
  name,
  meta,
  scores,
  onClose,
}: {
  name: string;
  meta: string;
  scores: Array<{ label: string; value: number | null }>;
  onClose?: () => void;
}) {
  return (
    <header className="border-b border-border p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-text">{name}</h2>
          <p className="mt-1 text-xs text-text-muted">{meta}</p>
        </div>
        {onClose ? <IconButton icon="close" label="Close panel" onClick={onClose} className="shadow-none" /> : null}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {scores.map((s) => (
          <ScoreBadge key={s.label} label={s.label} value={s.value} />
        ))}
      </div>
    </header>
  );
}
