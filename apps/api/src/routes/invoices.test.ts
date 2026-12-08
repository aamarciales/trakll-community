import { env } from "cloudflare:test";
import { describe, expect, it, vi } from "vitest";
import { Hono } from "hono";
import { and, eq, inArray } from "drizzle-orm";
import {
  defaultAppSettings,
  type InvoiceWithLineItems,
} from "@timeflow/shared";
import type { Context, Next } from "hono";
import { getDb, schema } from "../db/client";

// Bypass Clerk: the tests own the user id via the x-test-user header. The
// lifecycle logic under test is owner-scoping + state transitions, not auth.
vi.mock("../middleware/auth", () => ({
  requireAuth: (
    c: Context<{ Bindings: Env; Variables: { userId: string } }>,
    next: Next,
  ) => {
    c.set("userId", c.req.header("x-test-user") ?? "user_test");
    return next();
  },
}));

import invoicesRoute from "./invoices";
import timeEntriesRoute from "./time-entries";

const app = new Hono<{ Bindings: Env }>();
app.route("/invoices", invoicesRoute);
app.route("/time-entries", timeEntriesRoute);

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

const HOUR_MS = 3_600_000;

async function seedBillableEntries(user = "user_test", count = 1) {
  const db = getDb(env.DB);
  const now = Date.now();
  const clientId = crypto.randomUUID();
  const projectId = crypto.randomUUID();

  await db.insert(schema.clients).values({
    id: clientId,
    ownerUserId: user,
    name: "Acme Corp",
    email: null,
    address: null,
    currency: "USD",
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.projects).values({
    id: projectId,
    ownerUserId: user,
    clientId,
    name: "Website",
    color: "#22c55e",
    hourlyRateCents: 7_500,
    billable: true,
    budgetHours: null,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  });

  const entryIds: string[] = [];
  for (let i = 0; i < count; i++) {
    const id = crypto.randomUUID();
    entryIds.push(id);
    await db.insert(schema.timeEntries).values({
      id,
      ownerUserId: user,
      projectId,
      description: `Work ${i + 1}`,
      startedAt: now - (i + 2) * HOUR_MS,
      endedAt: now - (i + 1) * HOUR_MS,
      pausedAt: null,
      billable: true,
      hourlyRateCents: 7_500,
      invoicedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  return { db, clientId, projectId, entryIds };
}

function invoiceBody(clientId: string, entryIds: string[]) {
  return JSON.stringify({
    clientId,
    issueDate: Date.now(),
    lineItems: entryIds.map((id, i) => ({
      description: `Line ${i + 1}`,
      quantitySeconds: 3600,
      unitRateCents: 7_500,
      sourceTimeEntryIds: [id],
    })),
  });
}

async function createInvoice(clientId: string, entryIds: string[]) {
  const res = await request("/invoices", {
    method: "POST",
    body: invoiceBody(clientId, entryIds),
  });
  expect(res.status).toBe(201);
  return (await res.json()) as InvoiceWithLineItems;
}

async function saveTaxSettings(vatPercent: string, irpfPercent: string) {
  const db = getDb(env.DB);
  const now = Date.now();
  const data = JSON.stringify({
    ...defaultAppSettings(),
    taxesEnabled: true,
    vatPercent,
    irpfPercent,
  });
  await db
    .insert(schema.settings)
    .values({ ownerUserId: "user_test", data, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({
      target: schema.settings.ownerUserId,
      set: { data, updatedAt: now },
    });
}

describe("invoice lifecycle", () => {
  it("freezes taxes at creation and synchronizes the same stored total", async () => {
    const { db, clientId, entryIds } = await seedBillableEntries();
    await saveTaxSettings("19", "4");
    const invoice = await createInvoice(clientId, entryIds);

    expect(invoice.totalCents).toBe(8_625);
    expect(invoice.taxSnapshot).toEqual({
      taxesEnabled: true,
      vatPercent: 19,
      vatCents: 1_425,
      irpfPercent: 4,
      irpfCents: 300,
    });

    await saveTaxSettings("21", "0");
    await request(`/invoices/${invoice.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "sent" }),
    });
    const paidRes = await request(`/invoices/${invoice.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "paid" }),
    });
    expect(paidRes.status).toBe(200);
    const paid = (await paidRes.json()) as InvoiceWithLineItems;
    expect(paid.totalCents).toBe(8_625);
    expect(paid.taxSnapshot).toEqual(invoice.taxSnapshot);

    const outbox = await db
      .select()
      .from(schema.syncOutbox)
      .where(
        and(
          eq(schema.syncOutbox.ownerUserId, "user_test"),
          eq(schema.syncOutbox.externalId, invoice.id),
        ),
      );
    expect(JSON.parse(outbox[0]!.payload).amount).toBe(86.25);
  });

  it("retains unknown legacy taxes, total, and sent date on later edits", async () => {
    const { db, clientId, entryIds } = await seedBillableEntries();
    const invoice = await createInvoice(clientId, entryIds);
    await db
      .update(schema.invoices)
      .set({
        status: "sent",
        taxSnapshot: null,
        sentAt: null,
        totalCents: 8_400,
      })
      .where(
        and(
          eq(schema.invoices.id, invoice.id),
          eq(schema.invoices.ownerUserId, "user_test"),
        ),
      );
    await saveTaxSettings("21", "0");

    const res = await request(`/invoices/${invoice.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "sent", notes: "Updated note" }),
    });
    expect(res.status).toBe(200);
    const updated = (await res.json()) as InvoiceWithLineItems;
    expect(updated.taxSnapshot).toBeNull();
    expect(updated.sentAt).toBeNull();
    expect(updated.totalCents).toBe(8_400);
  });

  it("records sentAt once and keeps it when the invoice is edited or paid", async () => {
    const { clientId, entryIds } = await seedBillableEntries();
    const invoice = await createInvoice(clientId, entryIds);
    expect(invoice.sentAt).toBeNull();
    const sentAt = Date.now();
    const now = vi.spyOn(Date, "now").mockReturnValue(sentAt);
    try {
      const sentRes = await request(`/invoices/${invoice.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "sent" }),
      });
      expect(sentRes.status).toBe(200);
      expect(((await sentRes.json()) as InvoiceWithLineItems).sentAt).toBe(
        sentAt,
      );

      now.mockReturnValue(sentAt + 60_000);
      const editedRes = await request(`/invoices/${invoice.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "sent", notes: "Updated note" }),
      });
      const edited = (await editedRes.json()) as InvoiceWithLineItems;
      expect(edited.updatedAt).toBe(sentAt + 60_000);
      expect(edited.sentAt).toBe(sentAt);

      now.mockReturnValue(sentAt + 120_000);
      const paidRes = await request(`/invoices/${invoice.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "paid" }),
      });
      const paid = (await paidRes.json()) as InvoiceWithLineItems;
      expect(paid.paidAt).toBe(sentAt + 120_000);
      expect(paid.sentAt).toBe(sentAt);
    } finally {
      now.mockRestore();
    }
  });

  it("recalculates draft taxes with saved rates when a linked entry is deleted", async () => {
    const { db, clientId, entryIds } = await seedBillableEntries(
      "user_test",
      2,
    );
    await saveTaxSettings("19", "4");
    const invoice = await createInvoice(clientId, entryIds);
    await saveTaxSettings("21", "0");

    const res = await request(`/time-entries/${entryIds[0]}`, {
      method: "DELETE",
    });
    expect(res.status).toBe(204);
    const rows = await db
      .select()
      .from(schema.invoices)
      .where(
        and(
          eq(schema.invoices.id, invoice.id),
          eq(schema.invoices.ownerUserId, "user_test"),
        ),
      );
    expect(rows[0]!.subtotalCents).toBe(7_500);
    expect(rows[0]!.totalCents).toBe(8_625);
    expect(rows[0]!.taxSnapshot?.vatCents).toBe(1_425);
    expect(rows[0]!.taxSnapshot?.irpfCents).toBe(300);
  });

  it("creates a draft invoice and marks its entries invoiced", async () => {
    const { db, clientId, entryIds } = await seedBillableEntries(
      "user_test",
      2,
    );

    const invoice = await createInvoice(clientId, entryIds);
    expect(invoice.status).toBe("draft");
    expect(invoice.number).toBe("000001");
    expect(invoice.subtotalCents).toBe(15_000);

    const entries = await db
      .select()
      .from(schema.timeEntries)
      .where(inArray(schema.timeEntries.id, entryIds));
    expect(entries).toHaveLength(2);
    for (const entry of entries) expect(entry.invoicedAt).not.toBeNull();
  });

  it("rejects a line item with more than one source time entry", async () => {
    const { clientId, entryIds } = await seedBillableEntries("user_test", 2);

    const res = await request("/invoices", {
      method: "POST",
      body: JSON.stringify({
        clientId,
        issueDate: Date.now(),
        lineItems: [
          {
            description: "Grouped",
            quantitySeconds: 7200,
            unitRateCents: 7_500,
            sourceTimeEntryIds: entryIds,
          },
        ],
      }),
    });
    expect(res.status).toBe(400);
  });

  it("rejects invoicing an already-invoiced entry", async () => {
    const { clientId, entryIds } = await seedBillableEntries();
    await createInvoice(clientId, entryIds);

    const res = await request("/invoices", {
      method: "POST",
      body: invoiceBody(clientId, entryIds),
    });
    expect(res.status).toBe(409);
  });

  it("rejects invalid status transitions (draft → paid)", async () => {
    const { clientId, entryIds } = await seedBillableEntries();
    const invoice = await createInvoice(clientId, entryIds);

    const res = await request(`/invoices/${invoice.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "paid" }),
    });
    expect(res.status).toBe(409);
  });

  it("returns entries to the unbilled pool when an invoice is cancelled", async () => {
    const { db, clientId, entryIds } = await seedBillableEntries(
      "user_test",
      2,
    );
    const invoice = await createInvoice(clientId, entryIds);

    const sent = await request(`/invoices/${invoice.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "sent" }),
    });
    expect(sent.status).toBe(200);

    const cancelled = await request(`/invoices/${invoice.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "cancelled" }),
    });
    expect(cancelled.status).toBe(200);

    const entries = await db
      .select()
      .from(schema.timeEntries)
      .where(inArray(schema.timeEntries.id, entryIds));
    for (const entry of entries) expect(entry.invoicedAt).toBeNull();
  });

  it("marks paid: sets paidAt and records a sync outbox row", async () => {
    const { db, clientId, entryIds } = await seedBillableEntries();
    const invoice = await createInvoice(clientId, entryIds);

    await request(`/invoices/${invoice.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "sent" }),
    });
    const res = await request(`/invoices/${invoice.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "paid" }),
    });
    expect(res.status).toBe(200);
    const paid = (await res.json()) as { paidAt: number | null };
    expect(paid.paidAt).toBeTypeOf("number");

    // Integration env is unset in tests, so the attempt must be recorded as
    // failed — visible and retryable, never silently dropped.
    const outbox = await db
      .select()
      .from(schema.syncOutbox)
      .where(
        and(
          eq(schema.syncOutbox.kind, "invoice_paid"),
          eq(schema.syncOutbox.externalId, invoice.id),
        ),
      );
    expect(outbox).toHaveLength(1);
    expect(outbox[0]!.status).toBe("failed");
    expect(outbox[0]!.attempts).toBe(1);
    expect(outbox[0]!.lastError).toContain("not configured");
  });

  it("scopes invoices by owner", async () => {
    const { clientId, entryIds } = await seedBillableEntries();
    const invoice = await createInvoice(clientId, entryIds);

    const res = await request(`/invoices/${invoice.id}`, {}, "user_other");
    expect(res.status).toBe(404);
  });

  it("blocks deleting sent or paid invoices", async () => {
    const { db, clientId, entryIds } = await seedBillableEntries();
    const invoice = await createInvoice(clientId, entryIds);

    await request(`/invoices/${invoice.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "sent" }),
    });
    await request(`/invoices/${invoice.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "paid" }),
    });

    const res = await request(`/invoices/${invoice.id}`, { method: "DELETE" });
    expect(res.status).toBe(409);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe("invoice_locked");

    const rows = await db
      .select()
      .from(schema.invoices)
      .where(eq(schema.invoices.id, invoice.id));
    expect(rows).toHaveLength(1);
  });

  it("recomputes draft invoice subtotal when a linked entry is deleted", async () => {
    const { db, clientId, entryIds } = await seedBillableEntries(
      "user_test",
      2,
    );
    const invoice = await createInvoice(clientId, entryIds);

    const res = await request(`/time-entries/${entryIds[0]}`, {
      method: "DELETE",
    });
    expect(res.status).toBe(204);

    const rows = await db
      .select()
      .from(schema.invoices)
      .where(eq(schema.invoices.id, invoice.id));
    expect(rows).toHaveLength(1);
    expect(rows[0]!.subtotalCents).toBe(7_500);
    expect(rows[0]!.totalCents).toBe(7_500);
  });

  it("deletes a draft invoice and releases its entries", async () => {
    const { db, clientId, entryIds } = await seedBillableEntries();
    const invoice = await createInvoice(clientId, entryIds);

    const res = await request(`/invoices/${invoice.id}`, { method: "DELETE" });
    expect(res.status).toBe(204);

    const rows = await db
      .select()
      .from(schema.invoices)
      .where(eq(schema.invoices.id, invoice.id));
    expect(rows).toHaveLength(0);

    const entries = await db
      .select()
      .from(schema.timeEntries)
      .where(inArray(schema.timeEntries.id, entryIds));
    for (const entry of entries) expect(entry.invoicedAt).toBeNull();
  });

  it("blocks editing an entry on a sent invoice unless confirmed", async () => {
    const { clientId, entryIds } = await seedBillableEntries();
    const invoice = await createInvoice(clientId, entryIds);
    await request(`/invoices/${invoice.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "sent" }),
    });

    const blocked = await request(`/time-entries/${entryIds[0]}`, {
      method: "PATCH",
      body: JSON.stringify({ description: "Edited" }),
    });
    expect(blocked.status).toBe(409);
    const body = (await blocked.json()) as { error: { code: string } };
    expect(body.error.code).toBe("sent_invoice_locked");

    const confirmed = await request(`/time-entries/${entryIds[0]}`, {
      method: "PATCH",
      body: JSON.stringify({
        description: "Edited",
        confirmSentInvoiceEdit: true,
      }),
    });
    expect(confirmed.status).toBe(200);
  });
});

describe("billable invoice builder", () => {
  it("lists months and groups unbilled time by project", async () => {
    const { clientId, projectId } = await seedBillableEntries("user_test", 3);
    const d = new Date();
    const year = d.getFullYear();
    const month = d.getMonth() + 1;

    const monthsRes = await request(
      `/invoices/billable-months?clientId=${clientId}`,
    );
    expect(monthsRes.status).toBe(200);
    const months = (await monthsRes.json()) as Array<{
      year: number;
      month: number;
      totalCents: number;
      projectCount: number;
    }>;
    expect(months.some((m) => m.year === year && m.month === month)).toBe(true);
    expect(months[0]!.totalCents).toBe(22_500);

    const groupsRes = await request(
      `/invoices/billable-groups?clientId=${clientId}&year=${year}&month=${month}`,
    );
    expect(groupsRes.status).toBe(200);
    const payload = (await groupsRes.json()) as {
      groups: Array<{
        projectId: string;
        projectName: string;
        totalSeconds: number;
        totalCents: number;
        entryCount: number;
        entries: unknown[];
      }>;
      alreadyInvoiced: { entryCount: number; totalCents: number };
    };
    expect(payload.groups).toHaveLength(1);
    expect(payload.groups[0]!.projectId).toBe(projectId);
    expect(payload.groups[0]!.entryCount).toBe(3);
    expect(payload.groups[0]!.totalCents).toBe(22_500);
    expect(payload.groups[0]!.totalSeconds).toBe(10_800);
    expect(payload.alreadyInvoiced.entryCount).toBe(0);
  });

  it("places a late-evening Bogota session in August, not September UTC", async () => {
    const db = getDb(env.DB);
    const now = Date.now();
    const clientId = crypto.randomUUID();
    const projectId = crypto.randomUUID();
    const entryId = crypto.randomUUID();
    // 31 Aug 2026 23:19 Colombia = 1 Sep 04:19 UTC
    const startedAt = Date.UTC(2026, 8, 1, 4, 19, 0);
    const endedAt = startedAt + HOUR_MS;

    await db.insert(schema.clients).values({
      id: clientId,
      ownerUserId: "user_test",
      name: "Acme Corp",
      email: null,
      address: null,
      currency: "USD",
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(schema.projects).values({
      id: projectId,
      ownerUserId: "user_test",
      clientId,
      name: "Website",
      color: "#22c55e",
      hourlyRateCents: 7_500,
      billable: true,
      budgetHours: null,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(schema.timeEntries).values({
      id: entryId,
      ownerUserId: "user_test",
      projectId,
      description: "Night work",
      startedAt,
      endedAt,
      pausedAt: null,
      billable: true,
      hourlyRateCents: 7_500,
      invoicedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    const tz = encodeURIComponent("America/Bogota");
    const utcSep = await request(
      `/invoices/billable-groups?clientId=${clientId}&year=2026&month=9&timeZone=UTC`,
    );
    const bogotaAug = await request(
      `/invoices/billable-groups?clientId=${clientId}&year=2026&month=8&timeZone=${tz}`,
    );
    const utcSepBody = (await utcSep.json()) as {
      groups: Array<{ entryCount: number }>;
    };
    const bogotaAugBody = (await bogotaAug.json()) as {
      groups: Array<{ entryCount: number }>;
    };
    expect(utcSepBody.groups[0]?.entryCount).toBe(1);
    expect(bogotaAugBody.groups[0]?.entryCount).toBe(1);
  });
});
