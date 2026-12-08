#!/usr/bin/env bash
# Start API (wrangler :8787) + web (vite :5173) for local dev / Cursor Design Mode.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ ! -f apps/web/.env && ! -f apps/web/.env.local ]]; then
  echo "Missing apps/web/.env — copy .env.example and set VITE_CLERK_PUBLISHABLE_KEY."
  echo "  Or enable local dev bypass: VITE_DEV_AUTH_BYPASS=true (+ DEV_AUTH_BYPASS=true in apps/api/.dev.vars)."
  exit 1
fi

if [[ ! -f apps/api/.dev.vars ]]; then
  echo "Missing apps/api/.dev.vars — copy .dev.vars.example and set CLERK_SECRET_KEY."
  echo "  Or set DEV_AUTH_BYPASS=true for Clerk-free local dev."
  exit 1
fi

echo "→ Applying local D1 migrations…"
if ! pnpm db:migrate:local; then
  echo "⚠ Local migrate skipped (DB may already be up to date)."
fi

echo ""
echo "→ Starting API on http://localhost:8787"
echo "→ Starting web on http://localhost:5173  (open this in Cursor Simple Browser)"
echo "→ Press Ctrl+C to stop both"
echo ""

cleanup() {
  kill "$API_PID" "$WEB_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

pnpm dev:api &
API_PID=$!

# Give wrangler a moment to bind before vite proxies /api
sleep 2

pnpm dev &
WEB_PID=$!

wait "$API_PID" "$WEB_PID"
