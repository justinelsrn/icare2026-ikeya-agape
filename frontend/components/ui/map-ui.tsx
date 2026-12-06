"use client";

import { useState, type ReactNode } from "react";
import { SCALE_COLORS, SCALE_LABELS, type ScaleClass } from "@/lib/design/tokens";
import { Command as CommandPrimitive } from "cmdk";
import { Command, CommandEmpty, CommandItem, CommandList } from "@/components/shadcn/command";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/shadcn/popover";
import { Icon, IconButton, ScoreBadge, cn } from "./primitives";

/* ---------- Map legend with class counts ---------- */
const LEGEND_CLASSES: ScaleClass[] = [1, 2, 3, 4, 5];

/** `classLabels` renames classes for metrics with their own meaning (e.g. above / at the floor / below) and shows only those. */
export function MapLegend({
  title,
  counts,
  note,
  classLabels,
  children,
}: {
  title: string;
  counts: Partial<Record<ScaleClass | "na", number>>;
  note?: string;
  classLabels?: Partial<Record<ScaleClass, string>>;
  /** Extra content under the classes, e.g. a source caption. */
  children?: ReactNode;
}) {
  const classes = classLabels ? LEGEND_CLASSES.filter((c) => classLabels[c]) : LEGEND_CLASSES;
  const rows: Array<ScaleClass | "na"> = [...classes, "na"];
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
              {c === "na" ? "Not assessed" : (classLabels?.[c] ?? `${c} ${SCALE_LABELS[c]}`)}
            </span>
            <span className="num text-text-muted">{counts[c] ?? 0}</span>
          </li>
        ))}
      </ul>
      {note ? <p className="mt-2 text-2xs text-text-faint">{note}</p> : null}
      {children}
    </div>
  );
}

/* ---------- Map controls (zoom, reset, optional layer toggle) ---------- */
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
  /** Omit to hide the hazard-layers button. */
  onToggleLayers?: () => void;
  layersOpen?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <IconButton icon="plus" label="Zoom in" onClick={onZoomIn} className="glass" />
      <IconButton icon="minus" label="Zoom out" onClick={onZoomOut} className="glass" />
      <IconButton icon="reset" label="Reset view" onClick={onReset} className="glass" />
      {onToggleLayers ? (
        <IconButton
          icon="layers"
          label="Hazard layers"
          aria-pressed={layersOpen}
          onClick={onToggleLayers}
          className={cn("glass", layersOpen && "text-accent ring-2 ring-accent")}
        />
      ) : null}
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
/** `valueText` adds the formatted metric value under the badge, e.g. "4.6% of regular income"; `classText` renames the class. */
export function MapTooltip({
  name,
  province,
  value,
  label,
  valueText,
  classText,
}: {
  name: string;
  province: string;
  value: number | null;
  label: string;
  valueText?: string;
  classText?: string;
}) {
  return (
    <div className="glass pointer-events-none max-w-72 rounded-[var(--radius-lg)] px-3.5 py-2.5">
      <p className="text-sm font-semibold text-text">{name}</p>
      <p className="text-2xs text-text-muted">{province}</p>
      <div className="mt-1.5">
        <ScoreBadge label={label} value={value} text={classText} />
      </div>
      {valueText ? <p className="num mt-1 text-xs text-text">{valueText}</p> : null}
    </div>
  );
}

/* ---------- LGU search (name, province or PSGC) ----------
   Built on shadcn Popover + Command (cmdk) for combobox keyboard support: arrow keys, Enter, Escape,
   and correct ARIA roles. Matching happens outside (the API, or a local filter), so cmdk's own
   filtering is off and the caller passes `results` for the current query. */
export type LguOption = { psgc: string; name: string; province: string; region: string };

export const LGU_SEARCH_MIN_QUERY = 2;

export function LguSearch({
  results,
  onQueryChange,
  onSelect,
  loading = false,
  placeholder = "Search city, municipality or PSGC code",
}: {
  results: LguOption[];
  onQueryChange: (query: string) => void;
  onSelect: (o: LguOption) => void;
  loading?: boolean;
  placeholder?: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const showList = open && query.trim().length >= LGU_SEARCH_MIN_QUERY;
  const changeQuery = (value: string) => {
    setQuery(value);
    onQueryChange(value);
  };

  return (
    <Command label="Search LGU" shouldFilter={false} className="h-auto overflow-visible bg-transparent">
      <Popover open={showList} onOpenChange={setOpen}>
        <PopoverAnchor asChild>
          <div className="glass flex h-11 items-center gap-2 rounded-full px-4 text-text-muted focus-within:ring-2 focus-within:ring-accent">
            <Icon name="search" />
            <CommandPrimitive.Input
              value={query}
              onValueChange={(v) => {
                changeQuery(v);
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
            {loading && !results.length ? (
              <p className="py-4 text-center text-sm text-text-muted">Searching…</p>
            ) : (
              <CommandEmpty className="py-4 text-center text-sm text-text-muted">No LGU matches “{query.trim()}”.</CommandEmpty>
            )}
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
  children,
}: {
  name: string;
  meta: string;
  scores: Array<{ label: string; value: number | null }>;
  onClose?: () => void;
  /** Extra line under the badges, e.g. the gap score. */
  children?: ReactNode;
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
      {children}
    </header>
  );
}
