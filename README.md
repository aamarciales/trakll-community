# Trakll

[Read in Spanish · Leer en español](#español)

Track the time you spend on each client and project, then turn billable hours into invoices. The timer and activity dashboard help you see where your week went. The Finance workspace lets you record income and expenses and follow your account balances.

Trakll uses a React and Vite web app, a Hono API on Cloudflare Workers, and a D1 database managed with Drizzle. Clerk handles sign-in. The web app and API share Zod schemas from `packages/shared`.

Anyone with a GitHub account can suggest a change by opening an issue. To contribute code, make a fork and submit a pull request for review. [Open an issue](https://github.com/aamarciales/trakll-community/issues/new)

## Run a development copy

Use Node.js 22.12 or later and pnpm 9. Install dependencies and copy the sample settings from the repository root.

```sh
pnpm install --frozen-lockfile
cp .env.example apps/web/.env
cp .dev.vars.example apps/api/.dev.vars
```

Use the publishable key from your own Clerk application in `apps/web/.env` and the matching secret key in `apps/api/.dev.vars`. For a local session without a Clerk account, enable `VITE_DEV_AUTH_BYPASS=true` in the web settings and `DEV_AUTH_BYPASS=true` in the local API settings. Prepare the local D1 database and start the API and web app in separate terminals.

```sh
mkdir -p apps/web/dist
pnpm db:migrate:local
pnpm dev:api
```

```sh
pnpm dev
```

Vite serves the web app on port 5173 and proxies API requests to the Worker on port 8787. For your own deployment, create a D1 database in your Cloudflare account, configure its binding in `apps/api/wrangler.jsonc`, set `APP_BASE_URL` to your web origin, and apply `pnpm db:migrate:remote` to that database. To store attachments, also create the R2 bucket named in the configuration.

The optional desktop and Android clients load your own hosted web app. Set the hostname before packaging them. [Native client configuration](docs/03-architecture.md#native-clients)

## Working on Trakll

- The shared rules and repository map are in [AGENTS.md](AGENTS.md).
- The [data model](docs/02-data-model.md) and [architecture](docs/03-architecture.md) explain how time entries, invoices and account-scoped queries fit together. Invoice amounts are stored as integer cents.
- The [interface guide](docs/UI-GUIDELINES.md) describes the visual conventions. Project conventions are in the [engineering guide](docs/04-conventions.md).
- Run `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build` to check a change.

## Español

Registra el tiempo que dedicas a cada cliente y proyecto y convierte las horas facturables en facturas. El cronómetro y el panel de actividad te ayudan a ver en qué se fue la semana. En Finanzas puedes registrar ingresos y gastos y consultar los saldos de tus cuentas.

La aplicación web usa React y Vite. La API usa Hono en Cloudflare Workers y guarda los datos en D1 mediante Drizzle. Clerk gestiona el inicio de sesión. La web y la API comparten los esquemas de Zod de `packages/shared`.

Si tienes cuenta de GitHub, puedes proponer una mejora abriendo un *issue*. Para enviar código, crea tu copia con **Fork** y abre un *pull request* para que se revise. [Abrir un issue](https://github.com/aamarciales/trakll-community/issues/new)

### Ejecutar una copia de desarrollo

Usa Node.js 22.12 o posterior y pnpm 9. Desde la raíz del repositorio, instala las dependencias y copia los archivos de configuración de ejemplo.

```sh
pnpm install --frozen-lockfile
cp .env.example apps/web/.env
cp .dev.vars.example apps/api/.dev.vars
```

Coloca la clave pública de tu propia aplicación Clerk en `apps/web/.env` y la clave secreta correspondiente en `apps/api/.dev.vars`. Para probar en tu equipo sin una cuenta de Clerk, activa `VITE_DEV_AUTH_BYPASS=true` en la configuración local de la web y `DEV_AUTH_BYPASS=true` en la de la API. Prepara la base D1 local y arranca la API y la web en dos terminales.

```sh
mkdir -p apps/web/dist
pnpm db:migrate:local
pnpm dev:api
```

```sh
pnpm dev
```

Vite sirve la web en el puerto 5173 y envía las peticiones de la API al Worker en el puerto 8787. Para un despliegue propio, crea una base D1 en tu cuenta de Cloudflare, configura la conexión en `apps/api/wrangler.jsonc` define `APP_BASE_URL` con el origen de tu web y aplica `pnpm db:migrate:remote` a esa base. Para guardar adjuntos, crea también el bucket R2 indicado en la configuración.

Los clientes opcionales de escritorio y Android abren tu propia instalación web. Configura su dominio antes de empaquetarlos. [Configuración de los clientes nativos](docs/03-architecture.md#native-clients)

### Trabajar en Trakll

- Las reglas y la estructura del repositorio están en [AGENTS.md](AGENTS.md).
- El [modelo de datos](docs/02-data-model.md) y la [arquitectura](docs/03-architecture.md) explican cómo se relacionan las horas, las facturas y las consultas de cada cuenta. Los importes de las facturas se guardan como centavos enteros.
- La [guía de interfaz](docs/UI-GUIDELINES.md) describe las convenciones visuales. La [guía de desarrollo](docs/04-conventions.md) recoge las convenciones del proyecto.
- Usa `pnpm typecheck`, `pnpm lint`, `pnpm test` y `pnpm build` para comprobar un cambio.
