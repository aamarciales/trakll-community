import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import {
  eq,
  and,
  isNull,
  desc,
  gte,
  lte,
  isNotNull,
  inArray,
} from "drizzle-orm";
import {
  timerStartSchema,
  timeEntryCreateSchema,
  timeEntryUpdateSchema,
  recalculateInvoiceTaxSnapshot,
  invoiceTotalCents,
} from "@timeflow/shared";
import { getDb, schema } from "../db/client";
import { requireAuth, type AuthVars } from "../middleware/auth";
import { currentUserId } from "../middleware/user-scope";
import {
  computeTimerEndedAt,
  stopAllRunningTimers,
} from "../lib/stop-all-timers";
import {
  invoiceStatusByEntryIds,
  invoiceStatusForEntry,
  isSentOrPaidInvoice,
} from "../lib/entry-invoice-status";
import { sumCents } from "../lib/money";

const timeEntries = new Hono<{ Bindings: Env; Variables: AuthVars }>();

type Db = ReturnType<typeof getDb>;

/** Remove draft-invoice line items for an entry and refresh invoice totals (or drop empty drafts). */
async function detachEntryFromDraftInvoices(
  db: Db,
  userId: string,
  entryId: string,
  now: number,
): Promise<void> {
  const linked = await db
    .select({
      invoiceId: schema.invoiceLineItems.invoiceId,
      lineItemId: schema.invoiceLineItems.id,
      taxSnapshot: schema.invoices.taxSnapshot,
    })
    .from(schema.invoiceLineItems)
    .innerJoin(
      schema.invoices,
      eq(schema.invoiceLineItems.invoiceId, schema.invoices.id),
    )
    .where(
      and(
        eq(schema.invoiceLineItems.sourceTimeEntryId, entryId),
        eq(schema.invoices.ownerUserId, userId),
        eq(schema.invoices.status, "draft"),
      ),
    );

  if (linked.length === 0) return;

  const lineItemIds = linked.map((r) => r.lineItemId);
  const invoiceIds = [...new Set(linked.map((r) => r.invoiceId))];
  const removing = new Set(lineItemIds);

  const allItems = await db
    .select({
      id: schema.invoiceLineItems.id,
      invoiceId: schema.invoiceLineItems.invoiceId,
      amountCents: schema.invoiceLineItems.amountCents,
    })
    .from(schema.invoiceLineItems)
    .where(inArray(schema.invoiceLineItems.invoiceId, invoiceIds));

  const remainingAmountsByInvoice = new Map<string, number[]>();
  for (const item of allItems) {
    if (removing.has(item.id)) continue;
    const amounts = remainingAmountsByInvoice.get(item.invoiceId) ?? [];
    amounts.push(item.amountCents);
    remainingAmountsByInvoice.set(item.invoiceId, amounts);
  }

  const removeLineItems = db
    .delete(schema.invoiceLineItems)
    .where(inArray(schema.invoiceLineItems.id, lineItemIds));
  const invoiceWrites = invoiceIds.map((invoiceId) => {
    const amounts = remainingAmountsByInvoice.get(invoiceId) ?? [];
    if (amounts.length === 0) {
      return db
        .delete(schema.invoices)
        .where(
          and(
            eq(schema.invoices.id, invoiceId),
            eq(schema.invoices.ownerUserId, userId),
          ),
        );
    }
    const subtotalCents = sumCents(amounts);
    const savedTaxSnapshot =
      linked.find((row) => row.invoiceId === invoiceId)?.taxSnapshot ?? null;
    const taxSnapshot = savedTaxSnapshot
      ? recalculateInvoiceTaxSnapshot(subtotalCents, savedTaxSnapshot)
      : null;
    return db
      .update(schema.invoices)
      .set({
        subtotalCents,
        taxSnapshot,
        totalCents: invoiceTotalCents(subtotalCents, taxSnapshot),
        updatedAt: now,
      })
      .where(
        and(
          eq(schema.invoices.id, invoiceId),
          eq(schema.invoices.ownerUserId, userId),
        ),
      );
  });

  await db.batch([removeLineItems, ...invoiceWrites]);
}

timeEntries.use("*", requireAuth);

async function snapshotFromProject(
  db: ReturnType<typeof getDb>,
  userId: string,
  projectId: string | undefined,
  billableOverride?: boolean,
): Promise<{ billable: boolean; hourlyRateCents: number | null }> {
  if (!projectId) {
    return { billable: true, hourlyRateCents: null };
  }
  const project = await db
    .select({
      billable: schema.projects.billable,
      hourlyRateCents: schema.projects.hourlyRateCents,
    })
    .from(schema.projects)
    .where(
      and(
        eq(schema.projects.id, projectId),
        eq(schema.projects.ownerUserId, userId),
        isNull(schema.projects.archivedAt),
      ),
    )
    .limit(1);
  if (project.length === 0) {
    throw new Error("project_not_found");
  }
  const p = project[0]!;
  return {
    billable: p.billable,
    hourlyRateCents:
      (billableOverride ?? p.billable) ? p.hourlyRateCents : null,
  };
}

timeEntries.get("/running", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const rows = await db
    .select()
    .from(schema.timeEntries)
    .where(
      and(
        eq(schema.timeEntries.ownerUserId, userId),
        isNull(schema.timeEntries.endedAt),
      ),
    )
    .limit(1);
  return c.json(rows[0] ?? null);
});

timeEntries.get("/recent-projects", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const entries = await db
    .select({
      projectId: schema.timeEntries.projectId,
      startedAt: schema.timeEntries.startedAt,
    })
    .from(schema.timeEntries)
    .where(
      and(
        eq(schema.timeEntries.ownerUserId, userId),
        isNotNull(schema.timeEntries.projectId),
      ),
    )
    .orderBy(desc(schema.timeEntries.startedAt))
    .limit(50);

  const seen = new Set<string>();
  const projectIds: string[] = [];
  for (const e of entries) {
    if (e.projectId && !seen.has(e.projectId)) {
      seen.add(e.projectId);
      projectIds.push(e.projectId);
      if (projectIds.length >= 8) break;
    }
  }
  if (projectIds.length === 0) {
    return c.json([]);
  }

  const projects = await db
    .select({
      projectId: schema.projects.id,
      projectName: schema.projects.name,
      clientName: schema.clients.name,
      color: schema.projects.color,
    })
    .from(schema.projects)
    .innerJoin(schema.clients, eq(schema.projects.clientId, schema.clients.id))
    .where(
      and(
        eq(schema.projects.ownerUserId, userId),
        isNull(schema.projects.archivedAt),
        inArray(schema.projects.id, projectIds),
      ),
    );

  const byId = new Map(projects.map((p) => [p.projectId, p]));
  const result = projectIds
    .map((id) => byId.get(id))
    .filter((p): p is NonNullable<typeof p> => p != null);
  return c.json(result);
});

timeEntries.get("/", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const from = c.req.query("from");
  const to = c.req.query("to");
  const conditions = [
    eq(schema.timeEntries.ownerUserId, userId),
    isNotNull(schema.timeEntries.endedAt),
  ];
  if (from) {
    const fromMs = Number(from);
    if (Number.isNaN(fromMs)) {
      return c.json(
        {
          error: {
            code: "validation",
            message: "from and to must be numbers",
          },
        },
        400,
      );
    }
    conditions.push(gte(schema.timeEntries.startedAt, fromMs));
  }
  if (to) {
    const toMs = Number(to);
    if (Number.isNaN(toMs)) {
      return c.json(
        {
          error: {
            code: "validation",
            message: "from and to must be numbers",
          },
        },
        400,
      );
    }
    conditions.push(lte(schema.timeEntries.startedAt, toMs));
  }
  const rows = await db
    .select()
    .from(schema.timeEntries)
    .where(and(...conditions))
    .orderBy(desc(schema.timeEntries.startedAt));

  const invoicedIds = rows.filter((r) => r.invoicedAt != null).map((r) => r.id);
  const statusMap = await invoiceStatusByEntryIds(db, userId, invoicedIds);
  return c.json(
    rows.map((row) => ({
      ...row,
      invoiceStatus:
        row.invoicedAt != null ? (statusMap.get(row.id) ?? "draft") : null,
    })),
  );
});

timeEntries.post("/start", zValidator("json", timerStartSchema), async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const input = c.req.valid("json");
  const now = Date.now();

  let snapshot: { billable: boolean; hourlyRateCents: number | null };
  try {
    snapshot = await snapshotFromProject(db, userId, input.projectId);
  } catch {
    return c.json(
      { error: { code: "not_found", message: "Project not found" } },
      404,
    );
  }

  // Auto-stop any running entry before starting a new one (docs/specs/timer.md).
  await stopAllRunningTimers(db, userId, now);

  const row = {
    id: crypto.randomUUID(),
    ownerUserId: userId,
    projectId: input.projectId ?? null,
    description: input.description ?? "",
    startedAt: now,
    endedAt: null,
    pausedAt: null,
    billable: snapshot.billable,
    hourlyRateCents: snapshot.hourlyRateCents,
    invoicedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  await db.insert(schema.timeEntries).values(row);
  return c.json(row, 201);
});

timeEntries.post("/:id/stop", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const id = c.req.param("id");
  const now = Date.now();

  const existing = await db
    .select()
    .from(schema.timeEntries)
    .where(
      and(
        eq(schema.timeEntries.id, id),
        eq(schema.timeEntries.ownerUserId, userId),
        isNull(schema.timeEntries.endedAt),
      ),
    )
    .limit(1);

  if (existing.length === 0) {
    return c.json(
      { error: { code: "not_found", message: "Running entry not found" } },
      404,
    );
  }

  const entry = existing[0]!;
  const endedAt = computeTimerEndedAt(entry.startedAt, entry.pausedAt, now);

  const updated = await db
    .update(schema.timeEntries)
    .set({ endedAt, pausedAt: null, updatedAt: now })
    .where(
      and(
        eq(schema.timeEntries.id, id),
        eq(schema.timeEntries.ownerUserId, userId),
      ),
    )
    .returning();

  return c.json(updated[0]);
});

timeEntries.post("/:id/pause", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const id = c.req.param("id");
  const now = Date.now();

  const existing = await db
    .select()
    .from(schema.timeEntries)
    .where(
      and(
        eq(schema.timeEntries.id, id),
        eq(schema.timeEntries.ownerUserId, userId),
      ),
    )
    .limit(1);

  if (existing.length === 0) {
    return c.json(
      { error: { code: "not_found", message: "Time entry not found" } },
      404,
    );
  }

  const entry = existing[0]!;
  if (entry.endedAt != null) {
    return c.json(
      { error: { code: "conflict", message: "Timer is not running" } },
      409,
    );
  }
  if (entry.pausedAt != null) {
    return c.json(entry);
  }

  const updated = await db
    .update(schema.timeEntries)
    .set({ pausedAt: now, updatedAt: now })
    .where(
      and(
        eq(schema.timeEntries.id, id),
        eq(schema.timeEntries.ownerUserId, userId),
      ),
    )
    .returning();

  return c.json(updated[0]);
});

timeEntries.post("/:id/resume", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const id = c.req.param("id");
  const now = Date.now();

  const existing = await db
    .select()
    .from(schema.timeEntries)
    .where(
      and(
        eq(schema.timeEntries.id, id),
        eq(schema.timeEntries.ownerUserId, userId),
      ),
    )
    .limit(1);

  if (existing.length === 0) {
    return c.json(
      { error: { code: "not_found", message: "Time entry not found" } },
      404,
    );
  }

  const entry = existing[0]!;
  if (entry.endedAt != null) {
    return c.json(
      { error: { code: "conflict", message: "Timer is not running" } },
      409,
    );
  }
  if (entry.pausedAt == null) {
    return c.json(entry);
  }

  const pauseMs = now - entry.pausedAt;
  const updated = await db
    .update(schema.timeEntries)
    .set({
      startedAt: entry.startedAt + pauseMs,
      pausedAt: null,
      updatedAt: now,
    })
    .where(
      and(
        eq(schema.timeEntries.id, id),
        eq(schema.timeEntries.ownerUserId, userId),
      ),
    )
    .returning();

  return c.json(updated[0]);
});

timeEntries.post("/", zValidator("json", timeEntryCreateSchema), async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const input = c.req.valid("json");
  const now = Date.now();

  let snapshot: { billable: boolean; hourlyRateCents: number | null };
  try {
    snapshot = await snapshotFromProject(
      db,
      userId,
      input.projectId,
      input.billable,
    );
  } catch {
    return c.json(
      { error: { code: "not_found", message: "Project not found" } },
      404,
    );
  }

  const billable = input.billable ?? snapshot.billable;
  const hourlyRateCents =
    billable && snapshot.hourlyRateCents != null
      ? snapshot.hourlyRateCents
      : null;

  const row = {
    id: crypto.randomUUID(),
    ownerUserId: userId,
    projectId: input.projectId ?? null,
    description: input.description,
    startedAt: input.startedAt,
    endedAt: input.endedAt,
    pausedAt: null,
    billable,
    hourlyRateCents: billable ? hourlyRateCents : null,
    invoicedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  await db.insert(schema.timeEntries).values(row);
  return c.json(row, 201);
});

timeEntries.patch(
  "/:id",
  zValidator("json", timeEntryUpdateSchema),
  async (c) => {
    const db = getDb(c.env.DB);
    const userId = currentUserId(c);
    const id = c.req.param("id");
    const input = c.req.valid("json");

    const existing = await db
      .select()
      .from(schema.timeEntries)
      .where(
        and(
          eq(schema.timeEntries.id, id),
          eq(schema.timeEntries.ownerUserId, userId),
        ),
      )
      .limit(1);

    if (existing.length === 0) {
      return c.json(
        { error: { code: "not_found", message: "Time entry not found" } },
        404,
      );
    }

    const entry = existing[0]!;

    if (entry.invoicedAt != null) {
      const invStatus = await invoiceStatusForEntry(db, userId, id);
      if (isSentOrPaidInvoice(invStatus) && !input.confirmSentInvoiceEdit) {
        return c.json(
          {
            error: {
              code: "sent_invoice_locked",
              message:
                "Entry is on a sent or paid invoice; confirm edit to proceed",
            },
          },
          409,
        );
      }
    }

    const startedAt = input.startedAt ?? entry.startedAt;
    const endedAt = input.endedAt !== undefined ? input.endedAt : entry.endedAt;

    if (endedAt != null && endedAt <= startedAt) {
      return c.json(
        {
          error: {
            code: "validation",
            message: "endedAt must be after startedAt",
          },
        },
        400,
      );
    }

    let billable = input.billable ?? entry.billable;
    let hourlyRateCents = entry.hourlyRateCents;

    // Sending the same project while editing metadata must not reprice history.
    if (input.projectId !== undefined && input.projectId !== entry.projectId) {
      if (input.projectId === null) {
        hourlyRateCents = null;
      } else {
        try {
          const snapshot = await snapshotFromProject(
            db,
            userId,
            input.projectId,
            input.billable,
          );
          billable = input.billable ?? snapshot.billable;
          hourlyRateCents = billable ? snapshot.hourlyRateCents : null;
        } catch {
          return c.json(
            { error: { code: "not_found", message: "Project not found" } },
            404,
          );
        }
      }
    } else if (
      input.billable === true &&
      !entry.billable &&
      hourlyRateCents === null &&
      entry.projectId
    ) {
      try {
        hourlyRateCents = (
          await snapshotFromProject(db, userId, entry.projectId, true)
        ).hourlyRateCents;
      } catch {
        return c.json(
          { error: { code: "not_found", message: "Project not found" } },
          404,
        );
      }
    }
    // A billable toggle changes eligibility, not the historical rate snapshot.

    const now = Date.now();
    const updated = await db
      .update(schema.timeEntries)
      .set({
        description: input.description ?? entry.description,
        projectId:
          input.projectId !== undefined ? input.projectId : entry.projectId,
        startedAt,
        endedAt,
        billable,
        hourlyRateCents,
        updatedAt: now,
      })
      .where(
        and(
          eq(schema.timeEntries.id, id),
          eq(schema.timeEntries.ownerUserId, userId),
        ),
      )
      .returning();

    return c.json(updated[0]);
  },
);

timeEntries.delete("/:id", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const id = c.req.param("id");

  const existing = await db
    .select()
    .from(schema.timeEntries)
    .where(
      and(
        eq(schema.timeEntries.id, id),
        eq(schema.timeEntries.ownerUserId, userId),
      ),
    )
    .limit(1);

  if (existing.length === 0) {
    return c.json(
      { error: { code: "not_found", message: "Time entry not found" } },
      404,
    );
  }

  const entry = existing[0]!;

  if (entry.endedAt == null) {
    return c.json(
      {
        error: {
          code: "running",
          message: "Stop the timer before deleting this entry",
        },
      },
      400,
    );
  }

  if (entry.invoicedAt != null) {
    const invStatus = await invoiceStatusForEntry(db, userId, id);
    if (isSentOrPaidInvoice(invStatus)) {
      return c.json(
        {
          error: {
            code: "sent_invoice_locked",
            message: "Entry is on a sent or paid invoice and cannot be deleted",
          },
        },
        409,
      );
    }
  }

  const now = Date.now();
  await detachEntryFromDraftInvoices(db, userId, id, now);

  await db
    .delete(schema.timeEntries)
    .where(
      and(
        eq(schema.timeEntries.id, id),
        eq(schema.timeEntries.ownerUserId, userId),
      ),
    );

  return c.body(null, 204);
});

export default timeEntries;
