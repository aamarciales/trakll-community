import { env } from "cloudflare:test";
import { describe, expect, it, vi } from "vitest";
import { Hono, type Context, type Next } from "hono";
import { dashboardSummarySchema } from "@timeflow/shared";
import { getDb, schema } from "../db/client";

vi.mock("../middleware/auth", () => ({
  requireAuth: (
    c: Context<{ Bindings: Env; Variables: { userId: string } }>,
    next: Next,
  ) => {
    c.set("userId", "dashboard_owner");
    return next();
  },
}));

import dashboardRoute from "./dashboard";
const app = new Hono<{ Bindings: Env }>();
app.route("/dashboard", dashboardRoute);

describe("dashboard summary", () => {
  it("separates currencies and limits aggregates to the authenticated owner", async () => {
    const db = getDb(env.DB);
    const now = Date.now();
    for (const [index, currency, owner] of [
      ["a", "USD", "dashboard_owner"],
      ["b", "COP", "dashboard_owner"],
      ["c", "USD", "other_owner"],
    ]) {
      const id = `${index}-${crypto.randomUUID()}`;
      await db.insert(schema.clients).values({
        id,
        ownerUserId: owner!,
        name: id,
        currency: currency!,
        createdAt: now,
        updatedAt: now,
      });
      await db.insert(schema.projects).values({
        id,
        ownerUserId: owner!,
        clientId: id,
        name: id,
        color: "#123456",
        hourlyRateCents: 5000,
        billable: true,
        createdAt: now,
        updatedAt: now,
      });
      await db.insert(schema.timeEntries).values({
        id,
        ownerUserId: owner!,
        projectId: id,
        startedAt: now - 3600_000,
        endedAt: now,
        hourlyRateCents: 5000,
        billable: true,
        createdAt: now,
        updatedAt: now,
      });
      await db.insert(schema.invoices).values({
        id,
        ownerUserId: owner!,
        clientId: id,
        number: id,
        issueDate: now,
        paidAt: now,
        status: "paid",
        currency: currency!,
        subtotalCents: 10000,
        totalCents: 10000,
        createdAt: now,
        updatedAt: now,
      });
    }
    const response = await app.request(
      "/dashboard/summary?timeZone=America%2FBogota",
      {},
      env,
    );
    expect(response.status).toBe(200);
    const summary = dashboardSummarySchema.parse(await response.json());
    expect(summary.kpis.moneyByCurrency).toEqual([
      {
        currency: "COP",
        unbilledCents: 5000,
        earningsCents: 10000,
        earningsPrevCents: 0,
      },
      {
        currency: "USD",
        unbilledCents: 5000,
        earningsCents: 10000,
        earningsPrevCents: 0,
      },
    ]);
    expect(
      summary.charts.earningsByCurrency.map(
        (currency) => currency.months.at(-1)?.cents,
      ),
    ).toEqual([10000, 10000]);
    expect(summary.kpis.unbilledCents).toBe(5000);
    expect(summary.charts.hoursByDay).toHaveLength(7);
  });

  it("rejects an invalid IANA time zone", async () => {
    const response = await app.request(
      "/dashboard/summary?timeZone=Invalid%2FZone",
      {},
      env,
    );
    expect(response.status).toBe(400);
  });
});
