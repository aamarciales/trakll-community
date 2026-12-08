import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  defineWorkersConfig,
  readD1Migrations,
} from "@cloudflare/vitest-pool-workers/config";

// Route tests run inside workerd against a real (in-memory) D1 with the actual
// migrations applied. The compatibility date matches the workerd build bundled
// with @cloudflare/vitest-pool-workers, not wrangler.jsonc — tests only need
// D1 + crypto, nothing date-gated.
export default defineWorkersConfig(async () => {
  const migrationsDir = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    "drizzle",
  );
  const migrations = await readD1Migrations(migrationsDir);

  return {
    test: {
      setupFiles: ["./src/test/apply-migrations.ts"],
      poolOptions: {
        workers: {
          singleWorker: true,
          miniflare: {
            compatibilityDate: "2024-12-30",
            compatibilityFlags: ["nodejs_compat"],
            d1Databases: ["DB"],
            bindings: { TEST_MIGRATIONS: migrations },
          },
        },
      },
    },
  };
});
