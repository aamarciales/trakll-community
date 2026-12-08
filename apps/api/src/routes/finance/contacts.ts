import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { eq, and } from "drizzle-orm";
import {
  financeContactCreateSchema,
  financeContactUpdateSchema,
} from "@timeflow/shared";
import { financeSchema, getFinanceDb } from "../../db/finance-db";
import { requireAuth, type AuthVars } from "../../middleware/auth";
import { currentUserId } from "../../middleware/user-scope";

const contacts = new Hono<{ Bindings: Env; Variables: AuthVars }>();
contacts.use("*", requireAuth);

contacts.get("/", async (c) => {
  const userId = currentUserId(c);
  const db = getFinanceDb(c.env.DB);
  const rows = await db
    .select()
    .from(financeSchema.contacts)
    .where(eq(financeSchema.contacts.userId, userId));
  return c.json(rows);
});

contacts.get("/balances", async (c) => {
  const userId = currentUserId(c);
  const db = getFinanceDb(c.env.DB);

  const unsettled = await db
    .select({
      contactId: financeSchema.splitShares.contactId,
      contactName: financeSchema.contacts.name,
      amount: financeSchema.splitShares.amount,
      currency: financeSchema.splitShares.currency,
      settledAt: financeSchema.splitShares.settledAt,
    })
    .from(financeSchema.splitShares)
    .innerJoin(
      financeSchema.splits,
      eq(financeSchema.splitShares.splitId, financeSchema.splits.id),
    )
    .innerJoin(
      financeSchema.contacts,
      eq(financeSchema.splitShares.contactId, financeSchema.contacts.id),
    )
    .where(
      and(
        eq(financeSchema.splits.userId, userId),
        eq(financeSchema.contacts.userId, userId),
      ),
    );

  const byContact = new Map<
    number,
    {
      contactId: number;
      contactName: string;
      pendingAmount: number;
      currency: string;
      pendingCount: number;
    }
  >();

  for (const row of unsettled) {
    if (row.settledAt != null) continue;
    const existing = byContact.get(row.contactId);
    if (existing) {
      existing.pendingAmount += row.amount;
      existing.pendingCount += 1;
    } else {
      byContact.set(row.contactId, {
        contactId: row.contactId,
        contactName: row.contactName,
        pendingAmount: row.amount,
        currency: row.currency,
        pendingCount: 1,
      });
    }
  }

  return c.json([...byContact.values()]);
});

contacts.post("/", zValidator("json", financeContactCreateSchema), async (c) => {
  const userId = currentUserId(c);
  const body = c.req.valid("json");
  const db = getFinanceDb(c.env.DB);
  const now = new Date().toISOString();

  const result = await db
    .insert(financeSchema.contacts)
    .values({
      userId,
      name: body.name,
      email: body.email?.trim() ? body.email.trim() : null,
      notes: body.notes ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  return c.json(result[0], 201);
});

contacts.put(
  "/:id",
  zValidator("json", financeContactUpdateSchema),
  async (c) => {
    const userId = currentUserId(c);
    const id = parseInt(c.req.param("id"), 10);
    const body = c.req.valid("json");
    const db = getFinanceDb(c.env.DB);

    const updates: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };
    if (body.name !== undefined) updates.name = body.name;
    if (body.email !== undefined) {
      updates.email = body.email?.trim() ? body.email.trim() : null;
    }
    if (body.notes !== undefined) updates.notes = body.notes ?? null;

    const result = await db
      .update(financeSchema.contacts)
      .set(updates)
      .where(
        and(
          eq(financeSchema.contacts.id, id),
          eq(financeSchema.contacts.userId, userId),
        ),
      )
      .returning();

    if (result.length === 0) {
      return c.json({ error: { code: "not_found", message: "Contact not found" } }, 404);
    }
    return c.json(result[0]);
  },
);

contacts.delete("/:id", async (c) => {
  const userId = currentUserId(c);
  const id = parseInt(c.req.param("id"), 10);
  const db = getFinanceDb(c.env.DB);

  const linked = await db
    .select({ id: financeSchema.splitShares.id })
    .from(financeSchema.splitShares)
    .innerJoin(
      financeSchema.splits,
      eq(financeSchema.splitShares.splitId, financeSchema.splits.id),
    )
    .where(
      and(
        eq(financeSchema.splitShares.contactId, id),
        eq(financeSchema.splits.userId, userId),
      ),
    )
    .limit(1);

  if (linked.length > 0) {
    return c.json(
      {
        error: {
          code: "conflict",
          message: "Contact has split shares and cannot be deleted",
        },
      },
      409,
    );
  }

  const result = await db
    .delete(financeSchema.contacts)
    .where(
      and(
        eq(financeSchema.contacts.id, id),
        eq(financeSchema.contacts.userId, userId),
      ),
    )
    .returning();

  if (result.length === 0) {
    return c.json({ error: { code: "not_found", message: "Contact not found" } }, 404);
  }
  return c.body(null, 204);
});

export default contacts;
