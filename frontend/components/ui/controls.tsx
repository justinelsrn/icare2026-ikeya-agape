"use client";

/* Thin, app-specific wrappers over the shadcn components in components/shadcn.
   Screens use these instead of raw shadcn parts, so the look and the labels stay consistent. */

import type { ReactNode } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/shadcn/select";
import { Slider } from "@/components/shadcn/slider";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/shadcn/tooltip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/shadcn/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/shadcn/sheet";
import { Icon, cn } from "./primitives";

/* ---------- Labelled select (indicator, year, region filters) ---------- */
export type SelectOption<T extends string> = { value: T; label: string };

export function LabeledSelect<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<SelectOption<T>>;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <label className={cn("flex flex-col gap-1", className)}>
      <span className="text-2xs font-semibold uppercase tracking-wider text-text-muted">{label}</span>
      <Select value={value} onValueChange={(v) => onChange(v as T)}>
        <SelectTrigger className="w-full min-w-40 data-[size=default]:h-10">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  );
}

/* ---------- Year slider (LDRRMF 2018–2025, ARI 2009–2025) ---------- */
export function YearSlider({
  value,
  min,
  max,
  onChange,
  label = "Fiscal year",
}: {
  value: number;
  min: number;
  max: number;
  onChange: (year: number) => void;
  label?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <span className="text-2xs font-semibold uppercase tracking-wider text-text-muted">{label}</span>
        <span className="num text-sm font-semibold text-text" aria-live="polite">
          {value}
        </span>
      </div>
      <Slider value={[value]} min={min} max={max} step={1} onValueChange={([y]) => onChange(y)} aria-label={label} />
      <div className="num flex justify-between text-2xs text-text-faint" aria-hidden>
        <span>{min}</span>
        <span>{max}</span>
      </div>
    </div>
  );
}

/** The same slider with two thumbs, for a from-to range. */
export function YearRangeSlider({
  value,
  min,
  max,
  onChange,
  label,
}: {
  value: [from: number, to: number];
  min: number;
  max: number;
  onChange: (years: [from: number, to: number]) => void;
  label: string;
}) {
  const [from, to] = value;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <span className="text-2xs font-semibold uppercase tracking-wider text-text-muted">{label}</span>
        <span className="num text-sm font-semibold text-text" aria-live="polite">
          {from === to ? from : `${from}–${to}`}
        </span>
      </div>
      <Slider
        value={value}
        min={min}
        max={max}
        step={1}
        onValueChange={([start, end]) => onChange([start, end])}
        thumbLabels={[`${label}: from`, `${label}: to`]}
      />
    </div>
  );
}

/* ---------- Info tooltip: short definition next to a metric label ----------
   Put one <TooltipProvider> near the app root; this also works without it (wraps its own). */
export function InfoTooltip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger
          type="button"
          aria-label={`About ${label}`}
          className="inline-flex size-5 items-center justify-center rounded-full text-text-muted hover:bg-surface-3 hover:text-text"
        >
          <Icon name="info" size={14} />
        </TooltipTrigger>
        <TooltipContent className="max-w-64 text-left">{children}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/* ---------- Method dialog: "How is this computed?" with sources and legal basis ----------
   Opens from `trigger`, or is controlled with `open` / `onOpenChange` (e.g. one dialog shared by a list of chips). */
export function MethodDialog({
  trigger,
  title,
  description,
  open,
  onOpenChange,
  children,
}: {
  trigger?: ReactNode;
  title: string;
  description?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold text-text">{title}</DialogTitle>
          {description ? <DialogDescription className="text-sm text-text-muted">{description}</DialogDescription> : null}
        </DialogHeader>
        <div className="space-y-3 text-sm text-text">{children}</div>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Detail sheet: LGU panel on small screens (desktop uses the docked side panel) ---------- */
export function DetailSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-0 sm:max-w-md">
        <SheetHeader className="border-b border-border p-5">
          <SheetTitle className="text-xl font-semibold tracking-tight text-text">{title}</SheetTitle>
          {description ? <SheetDescription className="text-xs text-text-muted">{description}</SheetDescription> : null}
        </SheetHeader>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
