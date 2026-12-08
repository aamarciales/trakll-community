import { Hono } from "hono";
import clients from "./routes/clients";
import projects from "./routes/projects";
import timeEntries from "./routes/time-entries";
import invoices from "./routes/invoices";
import dashboard from "./routes/dashboard";
import activities from "./routes/activities";
import activityEntries from "./routes/activity-entries";
import goals from "./routes/goals";
import desktopAuth from "./routes/desktop-auth";
import settingsRoute from "./routes/settings";
import syncOutbox from "./routes/sync-outbox";
import finance from "./routes/finance";

// One Worker: Hono handles /api/*; everything else falls through to static
// assets (SPA) automatically. run_worker_first in wrangler.jsonc ensures the
// Worker — not SPA fallback — handles /api/* on direct navigation.
const app = new Hono<{ Bindings: Env }>();

app.get("/api/health", (c) => c.json({ status: "ok", at: Date.now() }));

app.route("/api/clients", clients);
app.route("/api/projects", projects);
app.route("/api/time-entries", timeEntries);
app.route("/api/invoices", invoices);
app.route("/api/dashboard", dashboard);
app.route("/api/activities", activities);
app.route("/api/activity-entries", activityEntries);
app.route("/api/goals", goals);
app.route("/api/desktop-auth", desktopAuth);
app.route("/api/settings", settingsRoute);
app.route("/api/sync-outbox", syncOutbox);
app.route("/api/finance", finance);

// Unknown /api/* path -> JSON 404 (don't let it fall through to index.html).
app.all("/api/*", (c) =>
  c.json({ error: { code: "not_found", message: "Unknown API route" } }, 404),
);

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      return app.fetch(request, env, ctx);
    }
    return env.ASSETS.fetch(request);
  },
};
