# trakll suite — UI guidelines (single style document)

Rules for building any interface in the suite — **Trak** (time tracking, `apps/web/src/features/*`) and **Finance** (`apps/web/src/features/finance`). Read this before generating layouts, components, or screens in either app.

**Source of truth for values:** `apps/web/src/styles/tokens.css`. Every color, radius, and shadow lives there once; both apps consume it. **Never hardcode a hex that exists as a token.**

---

## How the two design systems relate

Both apps share one visual identity (Hanken Grotesk, warm gray surfaces, orange brand) but render it through different mechanisms — a deliberate seam from the Finance merge:

| | Trak | Finance |
|---|---|---|
| Mechanism | Handwritten classes in `tf.css` | Tailwind v4 utilities + shadcn components |
| Token vocabulary | `--ink`, `--card`, `--inset`, `--line`, `--stop` | `--text`, `--surface`, `--surface-2`, `--border`, `--danger-strong` |
| Card | `.card` | `.pt-card` |
| Shell | `.tf-stage` / `.tf-frame` / `.tf-body` | `.pt-stage` / `.pt-frame` / `.pt-body` |
| Topbar | `<TfTopbar>` | `<PageHeader>` / `<TopBar>` |
| Sidebar | `<AppSidebar>` | `finance/components/layout/Sidebar` |
| Buttons | `.btn .btn-dark/.btn-light/.btn-ghost` | shadcn `<Button variant>` |
| Dialogs | `<ConfirmDialog>`, `EntitySheet`, tf modals | shadcn `<Dialog>` + `<FinanceConfirmDialog>` |
| Window chrome (Tauri) | shared `components/DesktopWindowChrome` | same component |

The vocabularies are aliases of the same primitives (see `tokens.css`): `--text` *is* `--ink`, `--surface` *is* `--card`, `--danger-strong` *is* `--stop`. Changing a primitive changes both apps.

**Rule:** inside `features/finance`, write Finance idiom; everywhere else, write tf idiom. Don't mix vocabularies in one file.

---

## Design tokens (names; values live in tokens.css)

### Surfaces
| Primitive | Finance alias | Use |
|---|---|---|
| `--bg` | `--bg` | App background, sidebar |
| `--bg-2` | `--surface-3` | Deeper inset surfaces |
| `--card` | `--surface` | Cards, main canvas, active nav pill |
| `--inset` | `--surface-2` | Search fields, inactive fills, tracks |

### Ink / text
| Primitive | Finance alias | Use |
|---|---|---|
| `--ink` | `--text` | Primary text, dark buttons |
| `--ink-2` | `--text-muted` | Secondary text |
| `--ink-3` | `--text-faint` | Placeholders, meta |
| `--line` | `--border` | Default borders |
| `--line-strong` | `--border-strong` | Inputs, emphasized borders |

### State / accent
| Primitive | Finance alias | Use |
|---|---|---|
| `--rec` / `--rec-soft` | same | Recording, paid, positive |
| `--stop` / `--stop-soft` | `--danger-strong` / `--danger-soft` | Destructive, overdue, stop button |
| `--brand` / `--brand-hover` / `--brand-soft` | same | CTAs (orange) |
| `--amber` / `--amber-soft` | `--warm`, `--gold` (+`-soft`) | Unbilled, partial, gold accents |
| `--info` / `--info-soft` | same | Sent/info states |

### Radii / shadows / layout
`--radius-card` 22 · `--radius-btn` 13 · `--radius-nav` 11 · `--radius-pill` 999 · `--radius-client` 9 · `--shadow-sm` (cards) · `--shadow-nav` (floating nav) · `--shadow-sheet` (sheets/modals) · `--sidebar-width` 218px.

Status colors (data model, both apps): unbilled = amber, sent/info = blue/info, paid = emerald/rec, cancelled = muted, overdue = stop.

---

## Typography

- **Hanken Grotesk** everywhere (loaded once from `tokens.css`). JetBrains Mono for Finance mono figures. No other fonts.
- `font-variant-numeric: tabular-nums` on **every** duration and money figure (`.fig` in Trak, `.font-mono`/`.tabular-nums` in Finance).
- Sentence case for UI strings. Letter-spacing `-0.012em` on body.

## Finance workspace and hierarchy

- `FinanceLayout` owns the centered 1180px `.pt-workspace` for every Finance page. Settings uses the same content bounds with its own scrolling pane. Do not add per-page viewport-wide or conflicting max-width wrappers.
- Finance page headers align with the content below them, without a second horizontal inset. Primary header actions have 44px targets; filters use the shared `Segmented` component.
- Use `.pt-panel` for flat content surfaces and `.pt-section-heading` for section titles. All panel colors and radii use Finance tokens. Existing `.pt-card` remains available for raised surfaces.
- Give one primary balance visual priority; supporting amounts are smaller and quiet. Keep currency labels separate and numeric columns aligned. Avoid repeating status, totals and zero-paid columns when the current view already provides that context.
- Use collapsible periods for long historical lists. Put the period total in the disclosure header so closed groups remain useful. Pending commitments and completed payments remain distinct views.
- Dense transaction tables become stacked rows on small screens; descriptions, equivalents, FX references, evidence and actions remain accessible. Configuration and supplementary charts must not push the primary task below them on mobile.

---

## Shared conventions (both apps)

- **Track workspace:** `AppLayout` owns `.tf-workspace` (1232px including 26px side gutters, leaving the same 1180px content width as Finance). Keep page headers, toolbars and body content aligned inside it. Scope Track layout rules to `styles/workspace.css`; route changes reset the main scroll container.
- Track list filters belong in `.tf-toolbar` below the page header. Use `.tf-summary-strip` for related metrics and `.tf-section-heading` for content sections. Detail views use `.tf-detail-body`, with a 300px supporting column on wide screens.
- Project work defaults to the current local calendar month. Use `WorkPeriodControl` and preserve `period` in detail links. Keep unbilled work primary; label tracked time, total work value and sessions already on invoices separately. Invoice collections use an explicitly stated all-history scope and totals per currency. Never label paid-only totals as invoiced.
- Today and Goals use `.tf-focus-body`: the timer and start list have priority, with supporting summaries alongside them on desktop and below the start list on mobile. Let the body scroll instead of clipping long lists into the viewport.
- Invoice and client-history tables become stacked rows on small screens. Preserve selection, date, value, status and keyboard navigation. Avoid placeholder columns containing only dashes. Printed invoices reset the shell height and width constraints.
- Settings uses `useSettingsSectionNav`: subtract a sticky navigation offset only when the navigation is inside the actual scrolling pane. Rebind the scroll spy when responsive layout changes the scroll container.

- **All UI strings via i18n** (`lib/i18n`, messages in `lib/i18n/messages/{en,es,finance-en,finance-es}.ts`). Never hardcode user-facing text in components.
  - Feature names must not collide across apps: Trak "Objetivos" (time) vs Finance "Metas financieras"; Trak "Facturas" (time invoices) vs Finance "Facturas Finance". When adding nav/palette entries, keep labels distinguishable out of context.
- **Destructive actions always get a styled confirm** — `<ConfirmDialog>` (Trak) or `<FinanceConfirmDialog>` (Finance). `window.confirm()` is banned.
- **Command palette** (⌘K, `components/CommandPalette.tsx`) must list routes from **both** apps; add new pages there.
- **API access:** one transport (`lib/api-client.ts` `createApi`). Trak features use it via `useApi` from `lib/api-provider`; Finance keeps its `@finance/lib/api` `useApi` wrapper (adds `ApiError` + `/finance` base) built on the same transport.
- **Query keys:** Trak keys live in `lib/query-keys.ts`; Finance keys in `@finance/lib/query-keys.ts`. No inline ad-hoc key arrays.
- **Money:** Trak = integer cents always; Finance = decimal floats (legacy, deliberate — see `docs/02-data-model.md`). Conversions only at the integration seam (`centsToDecimal`).
- **Exports:** Trak components use named exports; Finance pages use `export default` (required by `React.lazy` route splitting). Keep each side consistent.
- **Formatting:** Prettier (repo config, default style — double quotes + semicolons). Run `pnpm format`; don't hand-format.
- **Icons:** Lucide React only, stroke-width ~2. No emojis as functional UI.

---

## Accessibility

- AA contrast on light surfaces; visible focus styles (neutral ring — brand orange is reserved for CTAs, not focus).
- 44×44px touch targets on mobile; Esc closes sheets/dialogs; icon-only buttons need `aria-label`.

---

## Color mode

**Light only today.** Finance ships a `.dark` Tailwind variant but no dark palette exists; Trak has none. The dark theme lands as a token block in `tokens.css` (see the scaffold comment there) when the new Figma token set arrives — do not hand-roll dark styles per component before that.

---

## Updating tokens from Figma (procedure)

1. Update primitive values in `apps/web/src/styles/tokens.css` (and the `.dark` block if the set includes a dark theme). New tokens: add the primitive + both vocabulary aliases.
2. Update the token tables in this document if names changed.
3. `pnpm build` and eyeball both apps (Trak `/`, Finance `/finance`) — both consume the same file, one change propagates everywhere.
4. Only then touch component CSS, if the redesign changes structure and not just values.

---

## Self-check before shipping UI

- [ ] Colors/radii/shadows reference tokens, not ad-hoc hex?
- [ ] Right vocabulary for the app you're in (tf vs Finance)?
- [ ] Numbers tabular (`.fig` / `.font-mono`)?
- [ ] Strings in i18n, labels unambiguous across both apps?
- [ ] Destructive action behind a styled confirm dialog?
- [ ] New route added to the command palette?
- [ ] Light theme only (no hand-rolled dark styles)?
