import { defineConfig } from "drizzle-kit";

// Migrations are generated here, then applied with `wrangler d1 migrations apply`
// (see package.json scripts). The d1-http driver below is only needed for
// drizzle-kit introspection/push against remote; the normal flow uses wrangler.
export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "sqlite",
  driver: "d1-http",
  dbCredentials: {
    accountId: process.env.CLOUDFLARE_ACCOUNT_ID ?? "",
    databaseId: process.env.CLOUDFLARE_DATABASE_ID ?? "",
    token: process.env.CLOUDFLARE_D1_TOKEN ?? "",
  },
});
