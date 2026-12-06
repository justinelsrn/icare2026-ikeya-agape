# Design system: AGAPe

Decision support for LGU Budget Offices and Local DRRM Offices. The name and logo are placeholders.

Live style guide: run `npm run dev` and open `/design`.

## 1. Principles

1. **Calm by default, clear when it matters.** Light by default: green-tinted off-white canvas, white and glass panels, forest-green text. Greens carry the interface so it feels easy; warm colours appear only on values that need action. Strong colour appears only on values that need action.
2. **Every warning comes with a next step.** A "Below rule" pill is always followed by what to do and the legal basis.
3. **Numbers before adjectives.** Show "4.6% of regular income (rule: 5%)" before saying "below".
4. **Compare, don't accuse.** Peer comparisons carry the exploratory-indicator note. Contractor and official names never appear.
5. **Cite on the surface.** Every chart using outside data shows its source and license in a caption.
6. **No alarm theatrics.** No flashing, pulsing or sirens. Motion is under 200 ms and respects reduced-motion settings.

## 2. Foundations

### Colour

Source palette: White Chalk `#F6F4F1`, Radiant Dawn `#ECE2CE`, Sneezeweeds `#F2B635`, Tobiko Orange `#E45C10`, Kyuri Green `#4B5D16`, Blind Forest `#223300`. Other values are tints or shades of these, tuned for contrast.

**Themes:** light is the default (`:root`). `.theme-paper` is the flat print theme (no glass, no shadows). `.theme-dark` (forest) is optional, e.g. for a projector in a dim room.

| Role | Token | Light (default) | Use |
|---|---|---|---|
| Canvas | `--bg` | #eef2e6 | Page and map background |
| Panel | `--surface-1` | #ffffff | Solid panels, popovers |
| Card | `--surface-2` | #f4f6ee | Cards inside panels |
| Hover / pill track | `--surface-3` | #e5ecd7 | |
| Border | `--border` / `--border-strong` | #dbe2cc / #b5c296 | |
| Text | `--text` / `--text-muted` / `--text-faint` | #223300 / #4b5d16 / #596049 | Blind Forest, Kyuri Green, olive grey |
| Accent (interactive only) | `--accent` | #4b5d16 (Kyuri) | Primary buttons, selected tab/pill, selected LGU in charts. White text on it is 7.3:1. Never encodes data. |
| Focus ring | `--focus-ring` | #223300, 2px + 2px offset | All focusable elements (`:focus-visible`) |

**1–5 scale** (risk, hazard, exposure, vulnerability), filled with a thin dark inset outline (`--scale-outline`) so light classes stay visible on the light map:
`#e3d3ad · #f2b635 · #eb8a23 · #e45c10 · #9e3f09`, not assessed `#c9cdbd` (hatched). Class 1 is a darker Radiant Dawn so it doesn't vanish on the canvas.

**Status** (rule checks only, outlined pill + icon): pass `#22662a` (leaf green, distinct from the olive accent), near `#735300`, below `#9a3c08`, info `#44525f`.

**Hazard overlays** keep map conventions: flood blues, landslide browns, storm-surge violets.

**Chart series:** selected LGU = Kyuri (solid), peer group = slate blue `#4f7a9a` (dashed), region = amber `#d79a12` (dashed), national = olive grey `#8f9680` (dashed), appropriated bars = `#c9d3b2`.

### Icons

[Solar](https://www.shadcn.io/icons/solar) icon set, **linear** style only, by 480 Design (CC BY 4.0, credited in `LICENSE.md`). The SVG bodies live in `lib/design/icons.ts` (no runtime package) and render through `<Icon name="…" />` at 16 px by default (`size` prop to change). Icons inherit text colour. To add one, copy its body from `@iconify-json/solar` into `SOLAR_ICONS`.

### Glass

- Use `className="glass"` (or `<Panel variant="glass">`) **only on surfaces floating over the map**: LGU panel, search bar, return-period pills, layer toggles, map controls, legend, tooltip. Cards inside a panel stay solid.
- Recipe: white at 88% opacity, 18px backdrop blur with 140% saturation, 1px light border, soft green-tinted shadow.
- Fallbacks to a solid panel: browsers without `backdrop-filter`, `prefers-reduced-transparency`, print, and `.theme-paper`.
- At most about 6 glass surfaces on screen at once, to keep panning smooth on older office PCs.

### Readability check

Contrast ratios (WCAG 2.x). "Worst-case glass" is the glass fill over the darkest map colour behind it (Blind Forest, deep flood blue, burnt orange or surge violet).

| Text | On white | On card | On worst-case glass | Result |
|---|---|---|---|---|
| Text #223300 | 13.6 | 12.5 | 10.9 | AA, AAA |
| Muted #4b5d16 | 7.3 | 6.7 | 5.8 | AA |
| Faint #596049 (captions) | 6.6 | 6.0 | 5.3 | AA |
| Pass #22662a | 7.0 | 6.4 | 5.6 | AA |
| Near #735300 | 7.1 | 6.5 | 5.7 | AA |
| Below #9a3c08 | 6.9 | 6.4 | 5.5 | AA |
| Info #44525f | 8.0 | 7.4 | 6.4 | AA |
| White on accent button | 7.3 | | | AA |

| Scale class | Badge text contrast | Note |
|---|---|---|
| 1–3 | 9.2 / 7.5 / 5.3 | AA |
| 4 (Tobiko) | 3.8 | Below 4.5 for small text: badges are bold and always show number + label |
| 5 | 6.0 (chalk text) | AA |
| Fill vs canvas | 1.3–5.8 | Classes 1–3 are light by design; the inset outline separates them from the map |

Other checks:
- **Changes made after the check:** the glass fill was raised from 82% to 88%, and the caption and status colours were darkened, after the first pass came in under 4.5:1 on worst-case glass.
- **Focus:** a dark 2px ring with offset is visible on white, on glass and around green buttons.
- **Colour-blind view:** the scale runs light to dark as well as by hue, so classes still read in greyscale and in deuteranopia. Status pills never rely on colour alone, because they use an icon and a word.
- **Accent vs pass:** both are green, but the accent is olive and filled, while pass is leaf green, outlined and has a check icon.
- **Print:** paper theme removes glass, blur and shadows.
- **Motion:** respects `prefers-reduced-motion`.

### Typography

- **Public Sans** (UI): an open-source typeface designed for government interfaces. It stays neutral and readable at 12–13 px in dense panels.
- **IBM Plex Mono** (figures): tabular numbers for pesos, percentages and scores. Use the `.num` class.

| Token | Size | Use |
|---|---|---|
| `text-2xs` | 11 px | Sources, captions, legal basis |
| `text-xs` | 12 px | Labels, legends |
| `text-sm` | 13 px | Panel body |
| `text-base` | 15 px | Page body |
| `text-lg` | 18 px | Section titles |
| `text-xl` | 22 px | LGU name |
| `text-2xl` | 28 px | KPI values |

### Spacing, radius, elevation, motion

- 4 px spacing grid (Tailwind defaults). Panels use 20 px padding (`p-5`) and cards 16 px (`p-4`).
- Radius: 6 (controls), 10 (cards), 14 (panels).
- Elevation: `--shadow-float` for map controls and tooltips, `--shadow-panel` for the side panel.
- Motion: 120 ms for hover and 200 ms for panel changes, standard easing. Disabled under `prefers-reduced-motion`.

Tokens live in `app/globals.css` (CSS variables + Tailwind v4 `@theme`). Hex copies for MapLibre live in `lib/design/tokens.ts`.

## 3. Components (`components/ui`)

| Component | Anatomy / variants | States | Accessibility |
|---|---|---|---|
| `Panel` (solid | glass), `Card`, `SectionHeader` | Containers, title + description + action; glass only over the map | | Semantic `section`, `h3` |
| `Button` | primary / secondary / ghost; sm / md | hover, disabled | Native button |
| `IconButton` | 40 px round, icon + label | hover, pressed | `aria-label`, `title` |
| `ScoreBadge` | Filled 1–5 class, label + "4 · High" | not assessed | Text, not colour alone |
| `StatusPill` | Outlined pass / near / below / info + icon | | Icon + text |
| `Tabs` | Pill tabs: md (main) / sm (sub-tabs), optional badge | active (filled Kyuri), hover | `tablist`, arrow-key navigation |
| `SegmentedControl` | Flood return period 5 / 25 / 100-year | active | `radiogroup` |
| `LguSearch` | Input + results (name, province, PSGC) | typing, results, empty | `combobox` / `listbox` |
| `MapControls` | Zoom in/out, reset, hazard layers | layers open | Labelled buttons |
| `HazardLayerToggles` | Flood, landslide, storm surge with level swatches | on / off | Fieldset + checkboxes |
| `MapLegend` | Title, 5 classes + not assessed, counts, note | | Text labels |
| `MapTooltip` | LGU, province, score badge | | Non-interactive |
| `LguHeader` | Name, meta line, score badges, close | | `h2` |
| `StatTile` | Label, value, unit, delta, hint, optional status | good / bad delta | Text arrows |
| `ComplianceRow` | Rule, status, detail, next step, legal basis | pass / near / below | |
| `TrendChart` | Bars = appropriated, line = spent, by year | | `role="img"` + per-bar title |
| `RadarChart` | Axes 1–5; LGU filled, comparisons dashed | | `role="img"`, legend |
| `RankedBarList` | Rank rows, selected LGU highlighted, clickable | selected | `aria-current` |
| `IndicatorTable` | Indicator, year, raw value, score swatch, quintile | missing value "—" | `caption` |
| `AllocationBar` | Stacked bar + legend with amount and % | | `role="img"` |
| `InterventionCard` | Type, hazard, P25 / typical / P75 cost, fit label, evidence chip | fits / co-finance / national | |
| `EvidenceChip`, `EvidenceCard` | Effect + CI, towns, pre-trend, event-study mini chart, limits, sources | reduction / no change / not enough data | `details` for limits |
| `ActionItem` | Priority, action, why, basis | | Ordered list |
| `SourceCaption`, `ExploratoryNote` | Source + license links; comparison disclaimer | | |
| `EmptyState`, `Skeleton` | No data / loading | | Skeleton is `aria-hidden` |

## 3a. Interactive controls (shadcn/ui, `components/shadcn` → wrapped in `components/ui/controls.tsx`)

shadcn/ui (MIT) is used **only** where accessible interaction is hard to hand-roll: combobox search, select, slider, tooltip, dialog and sheet. Everything else stays in our own `components/ui`.

- **Files:** copied from the shadcn v4 "new-york" registry into `components/shadcn/` (`components.json` points the CLI there). Edit them freely; they are our code now.
- **Theme bridge:** `app/globals.css` maps shadcn names (`background`, `popover`, `primary`, `muted`, `ring`, …) onto our tokens. shadcn's `accent` (hover fill) is renamed to `surface-3` inside the copied files, because our `accent` is Kyuri green.
- **Icons:** lucide is replaced with our Solar `Icon` (tick, chevron-down/up, search, close).
- **Base fixes:** border colour defaults to `--color-border`; the global `:focus-visible` outline lives in `@layer base` so component utilities can override it; `tw-animate-css` provides enter/exit animations (disabled under reduced motion).
- **Use the wrappers, not raw shadcn parts, on screens:**
  - `LguSearch`: Popover + Command combobox (arrow keys, Enter, Escape; name, province or PSGC prefix).
  - `LabeledSelect`: indicator, year or region pickers.
  - `YearSlider`: fiscal year 2018–2025.
  - `InfoTooltip`: one-line metric definitions next to labels.
  - `MethodDialog`: "How is this computed?" with formula, sources and legal basis.
  - `DetailSheet`: LGU panel on small screens.
- **Adding another component:** fetch it from `raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/registry/new-york-v4/ui/<name>.tsx` (or `npx shadcn@latest add <name>` where ui.shadcn.com is reachable), then swap lucide icons for `Icon` and `bg-accent` for `bg-surface-3`.

## 4. Screens and tabs (only these)

1. **Map home (dark).**
   - Top-left: `LguSearch`, a metric switcher (Risk, Hazard, Exposure, Vulnerability, Disaster-fund share, 70% fund spent) and a year slider.
   - Left edge: `MapControls`. Bottom-left: `MapLegend`.
   - Municipality level only.
2. **LGU side panel** (right, 480–560 px): `LguHeader` plus three tabs.
   - **Monitor:** 3 `StatTile`s, `ComplianceRow`s (5% floor, 30% QRF, use of the 70% fund), `TrendChart` 2018–2025.
   - **Evaluate:**
     - Hazard: flood / landslide / surge shares, with `SegmentedControl` for return period.
     - Exposure: people in each flood class.
     - Vulnerability: Sensitivity and Adaptive Capacity, each with a radar and an indicator table.
     - Evidence: `EvidenceCard` per intervention type, then the LGU's completed flood-control projects by year.
   - **Improve:** plan inputs, `AllocationBar`, `InterventionCard`s, `ActionItem`s, and an "Open advisory report" button.
3. **Advisory report** (`/lgu/[psgc]/plan?fy=&rev=&total=&qrf=&tf=&hz=`, `.theme-paper`, a formal plan document on A4 or Letter via the browser's Print / Save as PDF, with "Page X of Y" footers): header, eight numbered sections (revenue basis, checks with legal basis, patterned allocation bar and table, intervention options, non-structural options, actions, notes and sources, sign-off), section 4 on a new page. Plan inputs live in the URL, so a saved link reopens the same advisory.
4. **Methodology & sources** (`.theme-paper`): formulas, assumptions, data sources and licenses, ethics statement.

**Removed from the reference:** Home button, bird search, Province/Region toggle, 3D / cloud / terrain buttons, Bird guide.

## 5. Writing rules

- Lead with the number, then the rule, then the action: "4.6% of regular income. Rule: 5%. Add ₱2.0M."
- Use "Below rule", never "violation" or "non-compliant".
- Use "Exploratory indicator" on every peer comparison.
- Show pesos as ₱1.2M / ₱340K in tight spaces and in full on the report.
