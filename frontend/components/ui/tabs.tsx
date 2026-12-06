"use client";

import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "./primitives";

export type TabItem<T extends string> = { value: T; label: string; badge?: ReactNode };

/** Underlined tabs for the LGU panel (Monitor / Evaluate / Improve) and sub-tabs. */
export function Tabs<T extends string>({
  items,
  value,
  onChange,
  size = "md",
  ariaLabel,
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (v: T) => void;
  size?: "sm" | "md";
  ariaLabel: string;
}) {
  const id = useId();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const onKey = (e: KeyboardEvent, i: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const next = (i + (e.key === "ArrowRight" ? 1 : -1) + items.length) % items.length;
    refs.current[next]?.focus();
    onChange(items[next].value);
  };
  return (
    <div role="tablist" aria-label={ariaLabel} className="inline-flex gap-1 rounded-full bg-surface-3 p-1">
      {items.map((t, i) => {
        const active = t.value === value;
        return (
          <button
            key={t.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="tab"
            id={`${id}-${t.value}`}
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.value)}
            onKeyDown={(e) => onKey(e, i)}
            className={cn(
              "inline-flex items-center gap-2 rounded-full font-medium transition-colors duration-[var(--duration-fast)]",
              size === "md" ? "px-4 py-1.5 text-sm" : "px-3 py-1 text-xs",
              active ? "bg-accent text-text-inverse shadow-sm" : "text-text-muted hover:bg-surface-1 hover:text-text",
            )}
          >
            {t.label}
            {t.badge}
          </button>
        );
      })}
    </div>
  );
}

/** Compact segmented control, e.g. flood return period 5 / 25 / 100-year. */
export function SegmentedControl<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (v: T) => void;
  ariaLabel: string;
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="glass inline-flex rounded-full p-1">
      {items.map((t) => {
        const active = t.value === value;
        return (
          <button
            key={t.value}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(t.value)}
            className={cn(
              "rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
              active ? "bg-accent text-text-inverse shadow-sm" : "text-text-muted hover:text-text",
            )}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
