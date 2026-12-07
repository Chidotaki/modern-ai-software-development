# NexoFlow Visual Direction Brief (Pre-Lab 06)

**Mode:** Operate (Impeccable primary authority; UI/UX Pro Max design-system research; Vercel Web Design Guidelines a11y/UX validation)  
**Stack:** Existing React 18 + Tailwind CSS (`lab03-nexoflow`, no new dependencies)

## 1. Current Visual Weaknesses (Codebase Audit)
- **Generic AI SaaS palette:** 209 hardcoded `indigo-*` classes over cool `bg-slate-50` + `bg-slate-900` sidebar.
- **Double elevation & bubbly radii:** 43 `rounded-2xl` containers combining `border` + `shadow-sm`/`shadow-2xs` ("ghost cards") on dense operational tables.
- **Typography & numeric drift:** `Plus Jakarta Sans` used on dense controls; `0` uses of `tabular-nums` across hours, dates, codes, and KPIs.
- **Accessibility & motion debt:** 28 `outline-none` with `0` `focus-visible` rings; 36 `transition-all` rules; non-semantic `<div onClick>` phase headers; missing `prefers-reduced-motion` and drawer `overscroll-behavior: contain`.

## 2. Recommended Visual Identity
- **Concept:** *Architectural Operations Ledger* — calm, high-trust workspace where the interface recedes into scheduling, dependency, and workload clarity.
- **Signature Move:** Hairline-ruled timetable rhythm with `tabular-nums` monospace codes/metrics (`PRJ-01`, `46h/40h`, `07/11/2026`) and a committed warm-stone + deep-petrol shell (not a gray screen with one accent).

## 3. Color Palette (Semantic Tokens, WCAG AA ≥ 4.5:1)
| Role | Token | HEX | Usage |
|---|---|---|---|
| Canvas Ground | `--bg-canvas` | `#F6F5F1` | Warm alabaster page background |
| Elevated Surface | `--bg-surface` | `#FFFFFF` | Tables, boards, drawers, modals |
| Secondary Chrome | `--bg-subtle` | `#EEECE6` | Toolbars, table headers, inactive pills |
| Sidebar Shell | `--bg-rail` | `#162328` | Deep slate-pine navigation rail |
| Primary Text | `--text-primary` | `#141C1F` | Headings, task titles, primary metrics |
| Secondary Text | `--text-muted` | `#526066` | Metadata, column headers, helper text |
| Hairline Border | `--border-subtle` | `#DDDAD2` | Structural dividers & card borders |
| Primary Accent | `--accent-primary` | `#0F766E` | Primary CTAs, active tabs, selected state |
| Accent Hover | `--accent-hover` | `#115E59` | Interactive hover/pressed primary states |
| Accent Tint | `--accent-soft` | `#E6F4F1` | Active row highlight, selected chip fill |

## 4. Typography Hierarchy (Fixed `rem` Scale, Vietnamese-Safe)
- **UI Sans:** `Inter` across headings, labels, buttons, and body (`text-wrap: balance` on headings; retire `Plus Jakarta Sans` from dense controls).
- **Data Mono:** `JetBrains Mono` strictly for task/project codes, dates, hour allocations, and percentages—always with `font-variant-numeric: tabular-nums`.
- **Scale:** Page Title `1.25rem/1.3` (`600`, `-0.02em`), Section/Phase `0.875rem/1.4` (`600`), Body/Row `0.8125rem/1.45` (`400/500`), Table Header/Meta `0.6875rem/1.2` (`600`, `+0.04em`).

## 5. Spacing, Density, Borders, Surfaces & Radii
- **4/8px Rhythm (Operate density):** Toolbar height `48px`; table rows `40px` compact / `44px` standard; section gap `20px`; card padding `16px`.
- **Single Elevation Rule:** Flat `#FFFFFF` surface + `1px solid #DDDAD2` border for static panels/cards (no shadow). Reserve soft offset shadow (`0 8px 24px rgba(20,28,31,0.10)`) strictly for floating popovers, drawers, and modals.
- **Radii:** Containers/tables `8px` (`rounded-lg`), controls/inputs/buttons `6px` (`rounded-md`), badges `4px` (`rounded`), pills `9999px` only for avatars and status dots.

## 6. Component Styling Direction
- **Navigation & Toolbars:** `#162328` rail with `#E6F4F1` active pill indicator on left edge (full pill fill, not a one-sided border bar); sticky `48px` white topbar separated by `1px solid #DDDAD2`; view switcher (`List | Board | Calendar | Timeline`) as a crisp segmented control.
- **Project Cards & Task Tables:** Replace nested cards with flat bordered rows/panels; sticky uppercase `11px` column headers on `#EEECE6`; `min-w-0 truncate` on titles; right-aligned `tabular-nums` effort/progress; subtle `#E6F4F1/60` row hover.
- **Status & Priority Indicators (Color + Dot/Icon + Label, never color-alone):**
  - *Status:* To Do `#526066`, In Progress `#0369A1`, Review `#6D28D9`, Blocked `#BE123C`, Completed `#15803D`, Cancelled `#94A3B8` (soft tinted 1px bordered tags).
  - *Priority:* Low `#64748B`, Medium `#0F766E`, High `#B45309`, Urgent `#BE123C` (compact text + icon, avoiding noisy rainbow pill walls).

## 7. AI-Generated Anti-Patterns to Avoid
- Default Tailwind Indigo/Violet gradients, glowing shadows, or decorative glass/blur.
- Uniform 4-column hero KPI cards with giant numbers + icons + kickers/eyebrows above headings.
- One-sided colored accent bars (`border-l-4`) on rounded boxes, nested cards, emoji icons, or `transition-all`.

## 8. Proposed Lab 06 Improvements (Prioritized, Behavior-Preserving)
1. **Tokenize Tailwind & CSS:** Define semantic CSS variables + `brand` petrol scale in `tailwind.config.js` and `src/styles/index.css`; theme selection, focus-visible ring (`#0F766E`), scrollbars, and `@media (prefers-reduced-motion: reduce)`.
2. **Shell & Toolbar Refactor:** Restyle `AppLayout` rail/topbar and `ProjectsPage` view switcher/filter bar with 48px rhythm and single-elevation borders.
3. **Core Data Surfaces:** Upgrade `ProjectListView`, `ProjectBoardView`, `DashboardPage`, and `TaskDetailDrawer` (`tabular-nums`, `8px/6px` radii, semantic `<button>` headers, `overscroll-behavior: contain`).
4. **A11y & Motion Sweep:** Replace all 28 `outline-none` with `focus-visible:ring-2`, replace 36 `transition-all` with explicit properties, and add `aria-label`/`aria-hidden` across icon controls.
