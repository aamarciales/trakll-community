# Trakll development guide

The web app tracks time, clients and invoices. Its finance workspace manages transactions, accounts and budgets. Each installation uses its own database and service configuration.

## Repository map

- `apps/web` contains the React frontend. English and Spanish messages live in `src/lib/i18n/messages/`.
- `apps/api` contains the Hono Worker and the D1 migrations in `drizzle/`.
- `packages/shared` contains the Zod contracts shared by the API and web app.
- `apps/desktop` contains the optional Tauri client.

## Changes

Scope queries to the verified user. Store invoice and billing amounts in integer cents and format it at the UI boundary. Use the account’s time zone for calendar-day boundaries. Keep translated labels together and preserve the existing query-key helpers when updating saved data.

Use fictional examples in tests. Run `pnpm check:agent-guards`, `pnpm typecheck`, `pnpm test` and `pnpm build` from the root. Consult the [architecture](docs/03-architecture.md) and [data model](docs/02-data-model.md) when changing a shared contract.
