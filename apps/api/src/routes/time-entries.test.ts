import { env } from "cloudflare:test";
import { describe, expect, it, vi } from "vitest";
import { Hono } from "hono";
import { createInvoiceTaxSnapshot } from "@timeflow/shared";
import { and, eq } from "drizzle-orm";
import type { Context, Next } from "hono";
import { getDb, schema } from "../db/client";

vi.mock("../middleware/auth", () => ({
  requireAuth: (
    c: Context<{ Bindings: Env; Variables: { userId: string } }>,
    next: Next,
  ) => {
    c.set("userId", c.req.header("x-test-user") ?? "user_test");
    return next();
  },
}));

import timeEntriesRoute from "./time-entries";
import activityEntriesRoute from "./activity-entries";

const app = new Hono<{ Bindings: Env }>();
app.route("/time-entries", timeEntriesRoute);
app.route("/activity-entries", activityEntriesRoute);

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

async function seedActivity(user = "user_test") {
  const db = getDb(env.DB);
  const now = Date.now();
  const activityId = crypto.randomUUID();
  await db.insert(schema.activities).values({
    id: activityId,
    ownerUserId: user,
    name: "Run",
    color: "#3b82f6",
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  });
  return { db, activityId };
}

describe("time entry stop while paused", () => {
  it("sets endedAt to pausedAt when stopped without resuming", async () => {
    const startRes = await request("/time-entries/start", {
      method: "POST",
      body: JSON.stringify({ description: "Work" }),
    });
    expect(startRes.status).toBe(201);
    const started = (await startRes.json()) as { id: string };

    await new Promise((r) => setTimeout(r, 1100));
    const pauseRes = await request(`/time-entries/${started.id}/pause`, {
      method: "POST",
    });
    expect(pauseRes.status).toBe(200);
    const paused = (await pauseRes.json()) as { pausedAt: number };

    const stopRes = await request(`/time-entries/${started.id}/stop`, {
      method: "POST",
    });
    expect(stopRes.status).toBe(200);
    const stopped = (await stopRes.json()) as {
      endedAt: number;
      pausedAt: null;
    };
    expect(stopped.endedAt).toBe(paused.pausedAt);
    expect(stopped.pausedAt).toBeNull();
  });

  it("auto-stops a paused entry at pausedAt when another timer starts", async () => {
    const db = getDb(env.DB);
    const startA = await request("/time-entries/start", {
      method: "POST",
      body: JSON.stringify({ description: "A" }),
    });
    const entryA = (await startA.json()) as { id: string };

    await new Promise((r) => setTimeout(r, 1100));
    const pauseRes = await request(`/time-entries/${entryA.id}/pause`, {
      method: "POST",
    });
    const paused = (await pauseRes.json()) as { pausedAt: number };

    const startB = await request("/time-entries/start", {
      method: "POST",
      body: JSON.stringify({ description: "B" }),
    });
    expect(startB.status).toBe(201);

    const rows = await db
      .select()
      .from(schema.timeEntries)
      .where(
        and(
          eq(schema.timeEntries.id, entryA.id),
          eq(schema.timeEntries.ownerUserId, "user_test"),
        ),
      );
    expect(rows[0]!.endedAt).toBe(paused.pausedAt);
  });
});

describe("activity entry stop while paused", () => {
  it("sets endedAt to pausedAt when stopped without resuming", async () => {
    const { activityId } = await seedActivity();
    const startRes = await request("/activity-entries/start", {
      method: "POST",
      body: JSON.stringify({ activityId }),
    });
    expect(startRes.status).toBe(201);
    const started = (await startRes.json()) as { id: string };

    await new Promise((r) => setTimeout(r, 1100));
    const pauseRes = await request(`/activity-entries/${started.id}/pause`, {
      method: "POST",
    });
    const paused = (await pauseRes.json()) as { pausedAt: number };

    const stopRes = await request(`/activity-entries/${started.id}/stop`, {
      method: "POST",
    });
    const stopped = (await stopRes.json()) as { endedAt: number };
    expect(stopped.endedAt).toBe(paused.pausedAt);
  });
});

describe("time entries list filters", () => {
  it("rejects non-numeric from filter", async () => {
    const res = await request("/time-entries?from=abc");
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe("validation");
  });
});

async function seedRatedProject(user = "user_test", rate = 5000) {
  const db = getDb(env.DB);
  const now = Date.now();
  const clientId = crypto.randomUUID();
  const projectId = crypto.randomUUID();
  await db.insert(schema.clients).values({
    id: clientId,
    ownerUserId: user,
    name: "Client",
    currency: "USD",
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.projects).values({
    id: projectId,
    ownerUserId: user,
    clientId,
    name: "Project",
    color: "#123456",
    hourlyRateCents: rate,
    billable: true,
    createdAt: now,
    updatedAt: now,
  });
  return { db, projectId, clientId };
}

describe("time entry historical rate snapshots", () => {
  it("restores the original rate after toggling billing off and on despite project repricing", async () => {
    const { db, projectId } = await seedRatedProject();
    const created = await request("/time-entries", {
      method: "POST",
      body: JSON.stringify({ projectId, startedAt: 1000, endedAt: 3601000 }),
    });
    const entry = (await created.json()) as { id: string };
    const disabled = await request(`/time-entries/${entry.id}`, {
      method: "PATCH",
      body: JSON.stringify({ projectId, billable: false }),
    });
    expect(await disabled.json()).toMatchObject({
      billable: false,
      hourlyRateCents: 5000,
    });
    await db
      .update(schema.projects)
      .set({ hourlyRateCents: 10000 })
      .where(
        and(
          eq(schema.projects.id, projectId),
          eq(schema.projects.ownerUserId, "user_test"),
        ),
      );
    const enabled = await request(`/time-entries/${entry.id}`, {
      method: "PATCH",
      body: JSON.stringify({ projectId, billable: true }),
    });
    expect(enabled.status).toBe(200);
    expect(await enabled.json()).toMatchObject({
      billable: true,
      hourlyRateCents: 5000,
    });
  });

  it("snapshots the project rate when an initially nonbillable session becomes billable", async () => {
    const { db, projectId } = await seedRatedProject();
    await db
      .update(schema.projects)
      .set({ billable: false })
      .where(
        and(
          eq(schema.projects.id, projectId),
          eq(schema.projects.ownerUserId, "user_test"),
        ),
      );
    const created = await request("/time-entries", {
      method: "POST",
      body: JSON.stringify({ projectId, startedAt: 1000, endedAt: 3601000 }),
    });
    const entry = (await created.json()) as {
      id: string;
      billable: boolean;
      hourlyRateCents: number | null;
    };
    expect(entry).toMatchObject({ billable: false, hourlyRateCents: null });
    const enabled = await request(`/time-entries/${entry.id}`, {
      method: "PATCH",
      body: JSON.stringify({ billable: true }),
    });
    expect(enabled.status).toBe(200);
    expect(await enabled.json()).toMatchObject({
      billable: true,
      hourlyRateCents: 5000,
    });
  });

  it("honors an explicit billable override when manually creating time on a nonbillable project", async () => {
    const { db, projectId } = await seedRatedProject();
    await db
      .update(schema.projects)
      .set({ billable: false })
      .where(
        and(
          eq(schema.projects.id, projectId),
          eq(schema.projects.ownerUserId, "user_test"),
        ),
      );
    const created = await request("/time-entries", {
      method: "POST",
      body: JSON.stringify({
        projectId,
        billable: true,
        startedAt: 1000,
        endedAt: 3601000,
      }),
    });
    expect(created.status).toBe(201);
    expect(await created.json()).toMatchObject({
      billable: true,
      hourlyRateCents: 5000,
    });
  });

  it("preserves the recorded rate and billable flag when resending an unchanged project", async () => {
    const { db, projectId } = await seedRatedProject();
    const created = await request("/time-entries", {
      method: "POST",
      body: JSON.stringify({ projectId, startedAt: 1000, endedAt: 3601000 }),
    });
    const entry = (await created.json()) as { id: string };
    await db
      .update(schema.projects)
      .set({ hourlyRateCents: 10000, billable: false })
      .where(
        and(
          eq(schema.projects.id, projectId),
          eq(schema.projects.ownerUserId, "user_test"),
        ),
      );
    const response = await request(`/time-entries/${entry.id}`, {
      method: "PATCH",
      body: JSON.stringify({ projectId, description: "Corrected description" }),
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      hourlyRateCents: 5000,
      billable: true,
      description: "Corrected description",
      startedAt: 1000,
      endedAt: 3601000,
    });
  });

  it("takes a fresh rate snapshot only when the project actually changes", async () => {
    const first = await seedRatedProject();
    const second = await seedRatedProject("user_test", 10000);
    const created = await request("/time-entries", {
      method: "POST",
      body: JSON.stringify({
        projectId: first.projectId,
        startedAt: 1000,
        endedAt: 3601000,
      }),
    });
    const entry = (await created.json()) as { id: string };
    const response = await request(`/time-entries/${entry.id}`, {
      method: "PATCH",
      body: JSON.stringify({ projectId: second.projectId }),
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      projectId: second.projectId,
      hourlyRateCents: 10000,
    });
  });

  it("rejects moving a session to another owner's project", async () => {
    const mine = await seedRatedProject();
    const other = await seedRatedProject("other");
    const created = await request("/time-entries", {
      method: "POST",
      body: JSON.stringify({
        projectId: mine.projectId,
        startedAt: 1000,
        endedAt: 3601000,
      }),
    });
    const entry = (await created.json()) as { id: string };
    const response = await request(`/time-entries/${entry.id}`, {
      method: "PATCH",
      body: JSON.stringify({ projectId: other.projectId }),
    });
    expect(response.status).toBe(404);
  });
});

describe("deleting time from taxed invoice drafts", () => {
  it("recalculates tax amounts at the draft's saved rates", async () => {
    const { db, projectId, clientId } = await seedRatedProject();
    const now = Date.now();
    const invoiceId = crypto.randomUUID();
    const entryIds: string[] = [];
    for (let index = 0; index < 2; index++) {
      const response = await request("/time-entries", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          startedAt: index * 7200_000,
          endedAt: index * 7200_000 + 3600_000,
        }),
      });
      const entry = (await response.json()) as { id: string };
      entryIds.push(entry.id);
      await db
        .update(schema.timeEntries)
        .set({ invoicedAt: now })
        .where(
          and(
            eq(schema.timeEntries.id, entry.id),
            eq(schema.timeEntries.ownerUserId, "user_test"),
          ),
        );
    }
    const taxSnapshot = createInvoiceTaxSnapshot(10000, {
      taxesEnabled: true,
      vatPercent: "19",
      irpfPercent: "0",
    });
    await db.insert(schema.invoices).values({
      id: invoiceId,
      ownerUserId: "user_test",
      clientId,
      number: invoiceId,
      status: "draft",
      issueDate: now,
      currency: "USD",
      subtotalCents: 10000,
      totalCents: 11900,
      taxSnapshot,
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(schema.invoiceLineItems).values(
      entryIds.map((entryId) => ({
        id: crypto.randomUUID(),
        invoiceId,
        sourceTimeEntryId: entryId,
        description: "Work",
        quantitySeconds: 3600,
        unitRateCents: 5000,
        amountCents: 5000,
        createdAt: now,
      })),
    );
    const response = await request(`/time-entries/${entryIds[0]}`, {
      method: "DELETE",
    });
    expect(response.status).toBe(204);
    const [invoice] = await db
      .select()
      .from(schema.invoices)
      .where(
        and(
          eq(schema.invoices.id, invoiceId),
          eq(schema.invoices.ownerUserId, "user_test"),
        ),
      );
    expect(invoice).toMatchObject({
      subtotalCents: 5000,
      totalCents: 5950,
      taxSnapshot: { vatPercent: 19, vatCents: 950 },
    });
  });
});
