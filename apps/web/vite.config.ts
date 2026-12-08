import path from "node:path";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { assertClerkPublishableKey } from "./src/lib/clerk-config";

// Web is a pure SPA. In dev it proxies /api to the Worker (wrangler dev on 8787).
// In prod the built dist/ is served by the apps/api Worker as static assets.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, path.resolve(__dirname), "");
  if (mode === "production") {
    assertClerkPublishableKey(env.VITE_CLERK_PUBLISHABLE_KEY);
  }
  const devAuthBypass = mode === "development" && env.VITE_DEV_AUTH_BYPASS === "true";

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@finance": path.resolve(__dirname, "src/features/finance"),
        ...(devAuthBypass
          ? {
              "@clerk/react/legacy": path.resolve(
                __dirname,
                "src/lib/clerk-dev-stub.tsx",
              ),
              "@clerk/react": path.resolve(
                __dirname,
                "src/lib/clerk-dev-stub.tsx",
              ),
            }
          : {}),
      },
    },
    server: {
      port: 5173,
      proxy: { "/api": "http://localhost:8787" },
    },
    build: { outDir: "dist" },
  };
});
