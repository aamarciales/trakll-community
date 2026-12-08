import { env } from "cloudflare:test";
import { describe, expect, it, vi } from "vitest";
import { Hono } from "hono";
import type { Context, Next } from "hono";
import { defaultAppSettings } from "@timeflow/shared";

vi.mock("../middleware/auth", () => ({
  requireAuth: (
    c: Context<{ Bindings: Env; Variables: { userId: string } }>,
    next: Next,
  ) => {
    c.set("userId", c.req.header("x-test-user") ?? "user_test");
    return next();
  },
}));

import settingsRoute from "./settings";

const app = new Hono<{ Bindings: Env }>();
app.route("/settings", settingsRoute);

function request(path: string, init: RequestInit = {}, user = "user_test") {
  return app.request(
    path,
    {
      ...init,
      headers: {
        "Content-Type": "application/json",
        "x-test-user": user,
        ...init.headers,
      },
    },
    env,
  );
}

describe("settings", () => {
  it("returns defaults with exists=false before the first save", async () => {
    const res = await request("/settings");
    expect(res.status).toBe(200);
    const body = (await res.json()) as { settings: unknown; exists: boolean };
    expect(body.exists).toBe(false);
    expect(body.settings).toEqual(defaultAppSettings());
  });

  it("round-trips a save and scopes it by owner", async () => {
    const saved = {
      ...defaultAppSettings(),
      businessName: "Estudio Andrés",
      taxesEnabled: true,
    };
    const put = await request("/settings", {
      method: "PUT",
      body: JSON.stringify(saved),
    });
    expect(put.status).toBe(200);

    const mine = (await (await request("/settings")).json()) as {
      settings: { businessName: string; taxesEnabled: boolean };
      exists: boolean;
    };
    expect(mine.exists).toBe(true);
    expect(mine.settings.businessName).toBe("Estudio Andrés");
    expect(mine.settings.taxesEnabled).toBe(true);

    const other = (await (
      await request("/settings", {}, "user_other")
    ).json()) as {
      exists: boolean;
    };
    expect(other.exists).toBe(false);
  });

  it("rejects an invalid payload", async () => {
    const res = await request("/settings", {
      method: "PUT",
      body: JSON.stringify({ defaultCurrency: "XYZ" }),
    });
    expect(res.status).toBe(400);
  });
});
