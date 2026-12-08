import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { eq, and, isNull, desc, inArray, sql } from "drizzle-orm";
import {
  invoiceCreateSchema,
  invoiceUpdateSchema,
  invoiceBulkDeleteSchema,
  appSettingsSchema,
  defaultAppSettings,
  createInvoiceTaxSnapshot,
  invoiceTotalCents,
  type InvoiceStatus,
} from "@timeflow/shared";
import { getDb, schema } from "../db/client";
import { requireAuth, type AuthVars } from "../middleware/auth";
import { currentUserId } from "../middleware/user-scope";
import { amountCents, sumCents } from "../lib/money";
import {
  fetchBillableRows,
  monthBoundsMs,
  monthKeyFromStartedAt,
  resolveTimeZone,
  rowToBillableEntry,
} from "../lib/billable-time";
import {
  isInvoiceNumberUniqueViolation,
  nextInvoiceNumber,
  nextInvoiceNumberAfterMax,
} from "../lib/invoices";
import { canTransition, paidAtForStatus } from "../lib/invoice-status";
import { buildPatrimonioIncomePayload } from "../lib/patrimonio-sync";
import { recordAndRunInvoicePaidSync } from "../lib/sync-outbox";

const invoices = new Hono<{ Bindings: Env; Variables: AuthVars }>();
invoices.use("*", requireAuth);

type Db = ReturnType<typeof getDb>;

type DeleteInvoiceResult = "deleted" | "not_found" | "locked";

/** Hard-delete an invoice and release its time entries back to the unbilled pool. */
async function deleteInvoiceById(
  db: Db,
  userId: string,
  invoiceId: string,
  now: number,
): Promise<DeleteInvoiceResult> {
  const invoiceRows = await db
    .select({ id: schema.invoices.id, status: schema.invoices.status })
    .from(schema.invoices)
    .where(
      and(
        eq(schema.invoices.id, invoiceId),
        eq(schema.invoices.ownerUserId, userId),
      ),
    )
    .limit(1);

  if (invoiceRows.length === 0) return "not_found";

  const status = invoiceRows[0]!.status;
  if (status === "paid" || status === "sent") return "locked";

  const lineItems = await db
    .select({ sourceTimeEntryId: schema.invoiceLineItems.sourceTimeEntryId })
    .from(schema.invoiceLineItems)
    .where(eq(schema.invoiceLineItems.invoiceId, invoiceId));

  const entryIds = lineItems
    .map((li) => li.sourceTimeEntryId)
    .filter((eid): eid is string => eid != null);

  const releaseEntries =
    entryIds.length > 0
      ? db
          .update(schema.timeEntries)
          .set({ invoicedAt: null, updatedAt: now })
          .where(
            and(
              inArray(schema.timeEntries.id, entryIds),
              eq(schema.timeEntries.ownerUserId, userId),
            ),
          )
      : null;
  const deleteInvoice = db
    .delete(schema.invoices)
    .where(
      and(
        eq(schema.invoices.id, invoiceId),
        eq(schema.invoices.ownerUserId, userId),
      ),
    );

  if (releaseEntries) {
    await db.batch([releaseEntries, deleteInvoice]);
  } else {
    await db.batch([deleteInvoice]);
  }

  return "deleted";
}

invoices.get("/", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const rows = await db
    .select()
    .from(schema.invoices)
    .where(eq(schema.invoices.ownerUserId, userId))
    .orderBy(desc(schema.invoices.createdAt));
  return c.json(rows);
});

invoices.get("/billable-months", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const clientId = c.req.query("clientId");
  const timeZone = resolveTimeZone(c.req.query("timeZone"));

  if (!clientId) {
    return c.json(
      { error: { code: "validation", message: "clientId is required" } },
      400,
    );
  }

  if (!timeZone) {
    return c.json(
      { error: { code: "validation", message: "timeZone is invalid" } },
      400,
    );
  }

  const client = await db
    .select()
    .from(schema.clients)
    .where(
      and(
        eq(schema.clients.id, clientId),
        eq(schema.clients.ownerUserId, userId),
        isNull(schema.clients.archivedAt),
      ),
    )
    .limit(1);

  if (client.length === 0) {
    return c.json(
      { error: { code: "not_found", message: "Client not found" } },
      404,
    );
  }

  // Wide window: all unbilled billable time for this client (single-user scale).
  const rows = await fetchBillableRows(db, userId, clientId, 0, Date.now());

  const monthMap = new Map<
    string,
    { year: number; month: number; totalCents: number; projectIds: Set<string> }
  >();

  for (const row of rows) {
    const entry = rowToBillableEntry(row);
    const { year, month } = monthKeyFromStartedAt(entry.startedAt, timeZone);
    const key = `${year}-${month}`;
    const bucket = monthMap.get(key) ?? {
      year,
      month,
      totalCents: 0,
      projectIds: new Set<string>(),
    };
    bucket.totalCents += entry.amountCents;
    if (entry.projectId) bucket.projectIds.add(entry.projectId);
    monthMap.set(key, bucket);
  }

  const months = [...monthMap.values()]
    .map((b) => ({
      year: b.year,
      month: b.month,
      totalCents: b.totalCents,
      projectCount: b.projectIds.size,
    }))
    .sort((a, b) => b.year - a.year || b.month - a.month);

  return c.json(months);
});

invoices.get("/billable-groups", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const clientId = c.req.query("clientId");
  const yearRaw = c.req.query("year");
  const monthRaw = c.req.query("month");
  const timeZone = resolveTimeZone(c.req.query("timeZone"));

  if (!clientId || !yearRaw || !monthRaw) {
    return c.json(
      {
        error: {
          code: "validation",
          message: "clientId, year, and month are required",
        },
      },
      400,
    );
  }

  const year = Number(yearRaw);
  const month = Number(monthRaw);
  if (Number.isNaN(year) || Number.isNaN(month) || month < 1 || month > 12) {
    return c.json(
      {
        error: {
          code: "validation",
          message: "year and month must be valid numbers",
        },
      },
      400,
    );
  }

  if (!timeZone) {
    return c.json(
      { error: { code: "validation", message: "timeZone is invalid" } },
      400,
    );
  }

  const client = await db
    .select()
    .from(schema.clients)
    .where(
      and(
        eq(schema.clients.id, clientId),
        eq(schema.clients.ownerUserId, userId),
        isNull(schema.clients.archivedAt),
      ),
    )
    .limit(1);

  if (client.length === 0) {
    return c.json(
      { error: { code: "not_found", message: "Client not found" } },
      404,
    );
  }

  const { fromMs, toMs } = monthBoundsMs(year, month, timeZone);
  const rows = await fetchBillableRows(
    db,
    userId,
    clientId,
    fromMs,
    toMs,
    "any",
  );

  const alreadyInvoiced = {
    entryCount: 0,
    totalSeconds: 0,
    totalCents: 0,
  };

  const groupMap = new Map<
    string,
    {
      projectId: string | null;
      projectName: string;
      totalSeconds: number;
      totalCents: number;
      entries: Array<{
        timeEntryId: string;
        description: string;
        startedAt: number;
        endedAt: number;
        quantitySeconds: number;
        unitRateCents: number;
        amountCents: number;
      }>;
    }
  >();

  for (const row of rows) {
    const entry = rowToBillableEntry(row);
    if (row.invoicedAt != null) {
      alreadyInvoiced.entryCount += 1;
      alreadyInvoiced.totalSeconds += entry.quantitySeconds;
      alreadyInvoiced.totalCents += entry.amountCents;
      continue;
    }
    const groupKey = entry.projectId ?? "__none__";
    const projectName = entry.projectName ?? "Trabajo";
    const group = groupMap.get(groupKey) ?? {
      projectId: entry.projectId,
      projectName,
      totalSeconds: 0,
      totalCents: 0,
      entries: [],
    };
    group.totalSeconds += entry.quantitySeconds;
    group.totalCents += entry.amountCents;
    group.entries.push({
      timeEntryId: entry.timeEntryId,
      description: entry.description,
      startedAt: entry.startedAt,
      endedAt: entry.endedAt,
      quantitySeconds: entry.quantitySeconds,
      unitRateCents: entry.unitRateCents,
      amountCents: entry.amountCents,
    });
    groupMap.set(groupKey, group);
  }

  const groups = [...groupMap.values()]
    .map((g) => ({
      projectId: g.projectId,
      projectName: g.projectName,
      totalSeconds: g.totalSeconds,
      totalCents: g.totalCents,
      entryCount: g.entries.length,
      entries: g.entries.sort((a, b) => b.startedAt - a.startedAt),
    }))
    .sort((a, b) => a.projectName.localeCompare(b.projectName));

  return c.json({ groups, alreadyInvoiced });
});

invoices.get("/billable", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const clientId = c.req.query("clientId");
  const from = c.req.query("from");
  const to = c.req.query("to");

  if (!clientId || !from || !to) {
    return c.json(
      {
        error: {
          code: "validation",
          message: "clientId, from, and to are required",
        },
      },
      400,
    );
  }

  const fromMs = Number(from);
  const toMs = Number(to);
  if (Number.isNaN(fromMs) || Number.isNaN(toMs)) {
    return c.json(
      { error: { code: "validation", message: "from and to must be numbers" } },
      400,
    );
  }

  const client = await db
    .select()
    .from(schema.clients)
    .where(
      and(
        eq(schema.clients.id, clientId),
        eq(schema.clients.ownerUserId, userId),
        isNull(schema.clients.archivedAt),
      ),
    )
    .limit(1);

  if (client.length === 0) {
    return c.json(
      { error: { code: "not_found", message: "Client not found" } },
      404,
    );
  }

  const rows = await fetchBillableRows(db, userId, clientId, fromMs, toMs);
  const result = rows
    .map(rowToBillableEntry)
    .sort((a, b) => b.startedAt - a.startedAt);

  return c.json(result);
});

invoices.post(
  "/bulk-delete",
  zValidator("json", invoiceBulkDeleteSchema),
  async (c) => {
    const db = getDb(c.env.DB);
    const userId = currentUserId(c);
    const { ids } = c.req.valid("json");
    const now = Date.now();
    let deleted = 0;
    let skipped = 0;

    for (const id of ids) {
      const result = await deleteInvoiceById(db, userId, id, now);
      if (result === "deleted") deleted++;
      else if (result === "locked") skipped++;
    }

    return c.json({ deleted, skipped });
  },
);

invoices.get("/:id", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const id = c.req.param("id");

  const invoiceRows = await db
    .select()
    .from(schema.invoices)
    .where(
      and(eq(schema.invoices.id, id), eq(schema.invoices.ownerUserId, userId)),
    )
    .limit(1);

  if (invoiceRows.length === 0) {
    return c.json(
      { error: { code: "not_found", message: "Invoice not found" } },
      404,
    );
  }

  const lineItems = await db
    .select()
    .from(schema.invoiceLineItems)
    .where(eq(schema.invoiceLineItems.invoiceId, id))
    .orderBy(schema.invoiceLineItems.createdAt);

  return c.json({ ...invoiceRows[0], lineItems });
});

invoices.post("/", zValidator("json", invoiceCreateSchema), async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const input = c.req.valid("json");
  const now = Date.now();

  const client = await db
    .select()
    .from(schema.clients)
    .where(
      and(
        eq(schema.clients.id, input.clientId),
        eq(schema.clients.ownerUserId, userId),
        isNull(schema.clients.archivedAt),
      ),
    )
    .limit(1);

  if (client.length === 0) {
    return c.json(
      { error: { code: "not_found", message: "Client not found" } },
      404,
    );
  }

  const allEntryIds = input.lineItems.flatMap((li) => li.sourceTimeEntryIds);
  if (allEntryIds.length === 0) {
    return c.json(
      {
        error: {
          code: "validation",
          message: "Each line item must link to at least one time entry",
        },
      },
      400,
    );
  }

  const entries = await db
    .select()
    .from(schema.timeEntries)
    .where(
      and(
        eq(schema.timeEntries.ownerUserId, userId),
        inArray(schema.timeEntries.id, allEntryIds),
      ),
    );

  if (entries.length !== allEntryIds.length) {
    return c.json(
      {
        error: {
          code: "not_found",
          message: "One or more time entries were not found",
        },
      },
      404,
    );
  }

  const entryById = new Map(entries.map((e) => [e.id, e]));
  for (const entryId of allEntryIds) {
    const entry = entryById.get(entryId)!;
    if (entry.invoicedAt != null) {
      return c.json(
        {
          error: {
            code: "conflict",
            message: "One or more time entries are already invoiced",
          },
        },
        409,
      );
    }
    if (
      !entry.billable ||
      entry.endedAt == null ||
      entry.hourlyRateCents == null
    ) {
      return c.json(
        {
          error: {
            code: "validation",
            message: "Only completed billable entries can be invoiced",
          },
        },
        400,
      );
    }
  }

  const maxRow = await db
    .select({
      maxNum: sql<
        number | null
      >`MAX(CAST(${schema.invoices.number} AS INTEGER))`,
    })
    .from(schema.invoices)
    .where(eq(schema.invoices.ownerUserId, userId));

  let number = nextInvoiceNumberAfterMax(maxRow[0]?.maxNum);
  const invoiceId = crypto.randomUUID();

  const lineItemRows = input.lineItems.map((li) => {
    const amount = amountCents(li.quantitySeconds, li.unitRateCents);
    return {
      id: crypto.randomUUID(),
      invoiceId,
      description: li.description,
      quantitySeconds: li.quantitySeconds,
      unitRateCents: li.unitRateCents,
      amountCents: amount,
      sourceTimeEntryId: li.sourceTimeEntryIds[0] ?? null,
      createdAt: now,
    };
  });

  const subtotalCents = sumCents(lineItemRows.map((li) => li.amountCents));
  const settingsRows = await db
    .select({ data: schema.settings.data })
    .from(schema.settings)
    .where(eq(schema.settings.ownerUserId, userId))
    .limit(1);
  const parsedSettings = appSettingsSchema.safeParse(
    settingsRows[0] ? JSON.parse(settingsRows[0].data) : {},
  );
  const taxSnapshot = createInvoiceTaxSnapshot(
    subtotalCents,
    parsedSettings.success ? parsedSettings.data : defaultAppSettings(),
  );

  const insertBatch = (invoiceNumber: string) =>
    db.batch([
      db.insert(schema.invoices).values({
        id: invoiceId,
        ownerUserId: userId,
        clientId: input.clientId,
        number: invoiceNumber,
        status: "draft",
        issueDate: input.issueDate,
        dueDate: input.dueDate ?? null,
        currency: client[0]!.currency,
        subtotalCents,
        totalCents: invoiceTotalCents(subtotalCents, taxSnapshot),
        taxSnapshot,
        notes: input.notes ?? null,
        sentAt: null,
        paidAt: null,
        createdAt: now,
        updatedAt: now,
      }),
      ...lineItemRows.map((li) =>
        db.insert(schema.invoiceLineItems).values(li),
      ),
      ...allEntryIds.map((entryId) =>
        db
          .update(schema.timeEntries)
          .set({ invoicedAt: now, updatedAt: now })
          .where(
            and(
              eq(schema.timeEntries.id, entryId),
              eq(schema.timeEntries.ownerUserId, userId),
            ),
          ),
      ),
    ]);

  try {
    await insertBatch(number);
  } catch (err) {
    if (!isInvoiceNumberUniqueViolation(err)) throw err;
    number = nextInvoiceNumber(number);
    await insertBatch(number);
  }

  const invoice = await db
    .select()
    .from(schema.invoices)
    .where(
      and(
        eq(schema.invoices.id, invoiceId),
        eq(schema.invoices.ownerUserId, userId),
      ),
    )
    .limit(1);

  const lineItems = await db
    .select()
    .from(schema.invoiceLineItems)
    .where(eq(schema.invoiceLineItems.invoiceId, invoiceId));

  return c.json({ ...invoice[0], lineItems }, 201);
});

invoices.patch("/:id", zValidator("json", invoiceUpdateSchema), async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const id = c.req.param("id");
  const input = c.req.valid("json");
  const now = Date.now();

  const invoiceRows = await db
    .select()
    .from(schema.invoices)
    .where(
      and(eq(schema.invoices.id, id), eq(schema.invoices.ownerUserId, userId)),
    )
    .limit(1);

  if (invoiceRows.length === 0) {
    return c.json(
      { error: { code: "not_found", message: "Invoice not found" } },
      404,
    );
  }

  const invoice = invoiceRows[0]!;
  const currentStatus = invoice.status as InvoiceStatus;
  const nextStatus = (input.status ?? currentStatus) as InvoiceStatus;

  if (input.status != null && !canTransition(currentStatus, input.status)) {
    return c.json(
      { error: { code: "conflict", message: "Invalid status transition" } },
      409,
    );
  }

  const invoiceUpdate = db
    .update(schema.invoices)
    .set({
      status: nextStatus,
      dueDate: input.dueDate !== undefined ? input.dueDate : invoice.dueDate,
      notes: input.notes !== undefined ? input.notes : invoice.notes,
      sentAt:
        currentStatus === "draft" && nextStatus === "sent"
          ? (invoice.sentAt ?? now)
          : invoice.sentAt,
      paidAt: paidAtForStatus(nextStatus, invoice.paidAt, now),
      updatedAt: now,
    })
    .where(
      and(eq(schema.invoices.id, id), eq(schema.invoices.ownerUserId, userId)),
    );

  if (nextStatus === "cancelled" && currentStatus !== "cancelled") {
    const lineItems = await db
      .select()
      .from(schema.invoiceLineItems)
      .where(eq(schema.invoiceLineItems.invoiceId, id));

    const entryIds = lineItems
      .map((li) => li.sourceTimeEntryId)
      .filter((eid): eid is string => eid != null);

    await db.batch([
      invoiceUpdate,
      ...entryIds.map((entryId) =>
        db
          .update(schema.timeEntries)
          .set({ invoicedAt: null, updatedAt: now })
          .where(
            and(
              eq(schema.timeEntries.id, entryId),
              eq(schema.timeEntries.ownerUserId, userId),
            ),
          ),
      ),
    ]);
  } else {
    await invoiceUpdate;
  }

  const updated = await db
    .select()
    .from(schema.invoices)
    .where(
      and(eq(schema.invoices.id, id), eq(schema.invoices.ownerUserId, userId)),
    )
    .limit(1);

  const items = await db
    .select()
    .from(schema.invoiceLineItems)
    .where(eq(schema.invoiceLineItems.invoiceId, id))
    .orderBy(schema.invoiceLineItems.createdAt);

  const updatedInvoice = updated[0]!;

  if (currentStatus !== "paid" && nextStatus === "paid") {
    const clientRows = await db
      .select({ name: schema.clients.name })
      .from(schema.clients)
      .where(
        and(
          eq(schema.clients.id, updatedInvoice.clientId),
          eq(schema.clients.ownerUserId, userId),
        ),
      )
      .limit(1);

    const paidAtMs = updatedInvoice.paidAt ?? now;
    const payload = buildPatrimonioIncomePayload({
      invoiceId: updatedInvoice.id,
      invoiceNumber: updatedInvoice.number,
      clientName: clientRows[0]?.name ?? "",
      totalCents: updatedInvoice.totalCents,
      currency: updatedInvoice.currency,
      paidAtMs,
      issueDateMs: updatedInvoice.issueDate,
    });

    // Outbox-backed: the intent is persisted before the attempt, so a failed
    // sync is a visible, retryable row (Settings → sync) instead of a lost log.
    await recordAndRunInvoicePaidSync(c.env, db, userId, payload);
  }

  return c.json({ ...updatedInvoice, lineItems: items });
});

invoices.delete("/:id", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const id = c.req.param("id");
  const now = Date.now();

  const result = await deleteInvoiceById(db, userId, id, now);
  if (result === "not_found") {
    return c.json(
      { error: { code: "not_found", message: "Invoice not found" } },
      404,
    );
  }
  if (result === "locked") {
    return c.json(
      {
        error: {
          code: "invoice_locked",
          message: "Sent or paid invoices cannot be deleted",
        },
      },
      409,
    );
  }

  return c.body(null, 204);
});

export default invoices;
