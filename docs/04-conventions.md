# 04 — Code conventions

## Language

- All code, identifiers, comments, and docs in English.
- Product UI strings in Spanish, in the content layer (`apps/web/src/lib/i18n.ts` or equivalent), never inline in logic. A component references a key; the Spanish text lives in one place.

## Money

- Integer minor units (cents) everywhere: DB, API, shared schema, client state.
- Trak values use `formatMoney` from `apps/web/src/lib/money.ts` (re-exported as `formatMoneyExact`). USD and EUR keep 2 decimals at every magnitude, so $143.50 never renders as $144. COP keeps cents up to 2 decimals (`$0.50`, `$1,500.50`) and omits `.00` on a whole peso (`$1,500`). The minus sits in front of the mark (`-$0.12`). A displayed zero has no minus (`$0`, `$0.00`, never `-$0`). The earnings chart Y-axis is the only caller of `formatMoneyAxisTick`, which uses compact ticks (`$4.2M`, `$1.2k`, `$950`) so a full amount fits. Do not use the tick formatter for a value.
- One amount calculator (`apps/api/src/lib/money.ts`): `amountCents(seconds, rateCents)` = `Math.round((seconds / 3600) * rateCents)`. Round exactly once, here.
- Never `parseFloat` an amount. Never multiply two floats to get money.

## Dates and durations

- Instants: epoch milliseconds (number). Store UTC.
- User-facing calendar days take an IANA zone. Bucket instants with `zonedDayKey` / `zonedParts` from `packages/shared` (`apps/api/src/lib/zoned-range.ts` turns those civil days into ranges). Parse `yyyy-MM-dd` keys with `parseLocalDateKey` from `apps/web/src/lib/civil-date.ts`. `new Date("yyyy-MM-dd")`, `parseISO`, and UTC day helpers label the previous day in Colombia.
- Durations: compute in seconds; format with one helper (`formatDuration(seconds)` → `"0:22:28"`). Use `tabular-nums` wherever a duration or amount renders.

## Naming

- API client functions: `<verb><Entity>` — `listClients`, `createInvoice`, `stopTimer`.
- React Query hooks: `use<Verb><Entity>` — `useClients`, `useCreateInvoice`. Reads use `useQuery`; writes use `useMutation` and invalidate the right keys.
- Drizzle tables: snake_case columns, plural table names (`time_entries`).
- Files: kebab-case (`invoice-builder.ts`); React components PascalCase in their own file.

## API shape

- Routes grouped by domain in `apps/api/src/routes/<domain>.ts`, mounted under `/api`.
- Validate every input with `zValidator` and the shared schema. Never trust the body's `owner_user_id` — set it from the verified token.
- Return a consistent shape: the resource (or list) on success; `{ error: { code, message } }` on failure, with a correct HTTP status. The frontend surfaces errors with a toast (sonner).
- Multi-table writes use a Drizzle batch/transaction so a half-written invoice can't happen.

## Frontend structure

- Feature-first: `apps/web/src/features/<domain>/` holds `api.ts` (client calls), `hooks/` (React Query), `components/`, and `pages/` for that domain. Shared primitives live in `components/ui` (shadcn). No premature `lib/` for single-use helpers.
- State: server state via React Query; local UI state via React hooks. No global store unless a real need appears (raise it first).

## Errors and messages

- UI errors say what happened and what to do, in Spanish, sentence case, no exclamation marks, no "por favor". Not "Algo salió mal".
- Empty states: one sentence naming the missing thing + one CTA. Never a sad illustration.

## Tests

- Test business logic: money/duration math, status transitions, invoice building, complex zod refinements.
- Do not test presentational components or thin React Query wrappers. Coverage for its own sake is noise.
- Runner: vitest. Co-locate tests as `*.test.ts` next to the unit.

## Comments and TODOs

- Comment the "why" of a non-obvious decision, not the "what".
- A TODO states what is missing and why it was deferred. Never a bare `// TODO: fix`.
