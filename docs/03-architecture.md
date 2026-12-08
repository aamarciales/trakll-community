# Application architecture

## Request flow

The browser runs a React app from `apps/web`. During development Vite forwards `/api` requests to the local Worker. In a hosted installation the Worker handles API requests with Hono and serves the built web files from the `ASSETS` binding.

The Worker verifies Clerk session tokens against the configured web origin. Account-scoped routes use the verified user ID. The web app and the API share Zod contracts in `packages/shared`. The [data model](02-data-model.md) describes how tracked time becomes invoice entries.

## Storage

The `DB` binding points to a D1 database. Drizzle migrations live in `apps/api/drizzle`. `pnpm db:migrate:local` applies them to local storage. For a deployment, first configure your own database ID, then run `pnpm db:migrate:remote` against that database.

The `FILES` binding stores finance attachments in R2. Document recognition can use model credentials supplied by the operator. The Worker applies OCR quotas to accounts and devices. An operator can configure one exempt account using its verified Clerk user ID in `OCR_UNLIMITED_USER_ID`.

## Optional services

Configure `APP_BASE_URL` with the exact web origin of your installation. Connection emails use the operator’s `EMAIL` binding and `INVITE_FROM_EMAIL`. An external finance integration uses the operator’s `PATRIMONIO_API_URL` and `PATRIMONIO_INTEGRATION_SECRET`. Application credentials belong in the Worker secret store.

## Native clients

The native clients in `apps/desktop` wrap a deployed web app. For a native release, replace the reserved hostname `app.trakll.example` with your own web hostname in the Tauri configuration, remote capabilities, desktop environment and authentication callback. Local desktop development uses the Vite URL.
