import { Hono } from "hono";
import { eq, and } from "drizzle-orm";
import { financeSchema, getFinanceDb } from "../../db/finance-db";
import {
  assertTransactionUnchanged,
  isFinanceWriteConflict,
  debtTransactionUpdates,
} from "../../lib/finance/debt-transaction";
import { requiresFxRate } from "../../lib/finance/currency";
import { requireAuth, type AuthVars } from "../../middleware/auth";
import { currentUserId } from "../../middleware/user-scope";

const invoices = new Hono<{ Bindings: Env; Variables: AuthVars }>();
invoices.use("*", requireAuth);
invoices.onError((error, c) => {
  if (isFinanceWriteConflict(error))
    return c.json(
      { error: "The transaction or debt changed. Reload and try again." },
      409,
    );
  console.error(error);
  return c.json({ error: "Could not save the invoice" }, 500);
});

invoices.get("/", async (c) => {
  const userId = currentUserId(c);
  const db = getFinanceDb(c.env.DB);
  const results = await db.query.invoices.findMany({
    where: (i, { eq }) => eq(i.userId, userId),
  });
  return c.json(results);
});

invoices.post("/", async (c) => {
  const userId = currentUserId(c);
  const body = await c.req.json();

  if (requiresFxRate(body.currency) && (!body.trm || body.trm <= 1)) {
    return c.json(
      {
        error: `Invalid FX rate for ${body.currency}. Must be greater than 1.`,
      },
      400,
    );
  }

  const db = getFinanceDb(c.env.DB);

  const values: Record<string, unknown> = {
    userId,
    createdAt: new Date().toISOString(),
  };
  const allowedFields = [
    "transactionId",
    "date",
    "merchant",
    "branch",
    "subtotal",
    "discount",
    "total",
    "currency",
    "trm",
    "itemCount",
    "invoiceNumber",
    "paymentMethod",
    "location",
    "notes",
    "attachmentUrl",
  ];
  for (const key of allowedFields) {
    if (body[key] !== undefined) values[key] = body[key];
  }

  try {
    const result = await db
      .insert(financeSchema.invoices)
      .values(values as typeof financeSchema.invoices.$inferInsert)
      .returning();
    return c.json(result[0]);
  } catch (err) {
    console.error("Finance invoice insert error:", err);
    return c.json(
      {
        error: `Could not create invoice: ${err instanceof Error ? err.message : String(err)}`,
      },
      500,
    );
  }
});

invoices.put("/:id", async (c) => {
  const userId = currentUserId(c);
  const id = parseInt(c.req.param("id"), 10);
  const body = await c.req.json();
  const db = getFinanceDb(c.env.DB);

  const updates: Record<string, unknown> = {};
  const allowedFields = [
    "transactionId",
    "date",
    "merchant",
    "branch",
    "subtotal",
    "discount",
    "total",
    "currency",
    "trm",
    "itemCount",
    "invoiceNumber",
    "paymentMethod",
    "location",
    "notes",
    "attachmentUrl",
  ];
  for (const key of allowedFields) {
    if (body[key] !== undefined) updates[key] = body[key];
  }

  try {
    const result = await db
      .update(financeSchema.invoices)
      .set(updates)
      .where(
        and(
          eq(financeSchema.invoices.id, id),
          eq(financeSchema.invoices.userId, userId),
        ),
      )
      .returning();

    return c.json(result[0]);
  } catch (err) {
    console.error("Finance invoice update error:", err);
    return c.json(
      {
        error: `Could not update invoice: ${err instanceof Error ? err.message : String(err)}`,
      },
      500,
    );
  }
});

invoices.delete("/:id", async (c) => {
  const userId = currentUserId(c);
  const id = parseInt(c.req.param("id"), 10);
  const db = getFinanceDb(c.env.DB);
  const { invoices: invTable, invoiceItems, transactions } = financeSchema;

  const inv = await db.query.invoices.findFirst({
    where: (i, { eq, and }) => and(eq(i.id, id), eq(i.userId, userId)),
  });
  if (!inv) return c.json({ error: "Not found" }, 404);

  const linkedTx = inv.transactionId
    ? await db.query.transactions.findFirst({
        where: (t, { eq, and }) =>
          and(eq(t.id, inv.transactionId!), eq(t.userId, userId)),
      })
    : null;

  let canCascadeTransaction = true;
  if (linkedTx) {
    const linkedCommitment = await db.query.titheCommitments.findFirst({
      where: (tc, { eq, and }) =>
        and(eq(tc.incomeTransactionId, linkedTx.id), eq(tc.userId, userId)),
    });
    if (linkedCommitment) {
      const linkedPayments = await db.query.commitmentPayments.findMany({
        where: (cp, { eq }) => eq(cp.commitmentId, linkedCommitment.id),
      });
      if (linkedPayments.length > 0) canCascadeTransaction = false;
    }
    const tithePayment = await db.query.tithePayments.findFirst({
      where: (tp, { eq, and }) =>
        and(eq(tp.transactionId, linkedTx.id), eq(tp.userId, userId)),
    });
    if (tithePayment) canCascadeTransaction = false;
  }

  const debtUpdates =
    linkedTx && canCascadeTransaction
      ? await debtTransactionUpdates(db, userId, linkedTx)
      : [];
  await db.batch([
    db.delete(invoiceItems).where(eq(invoiceItems.invoiceId, id)),
    ...(linkedTx ? [assertTransactionUnchanged(db, userId, linkedTx)] : []),
    db
      .delete(invTable)
      .where(and(eq(invTable.id, id), eq(invTable.userId, userId))),
    ...(linkedTx && canCascadeTransaction
      ? [
          db
            .delete(transactions)
            .where(
              and(
                eq(transactions.id, linkedTx.id),
                eq(transactions.userId, userId),
              ),
            ),
          ...debtUpdates,
          db
            .delete(financeSchema.titheCommitments)
            .where(
              and(
                eq(
                  financeSchema.titheCommitments.incomeTransactionId,
                  linkedTx.id,
                ),
                eq(financeSchema.titheCommitments.userId, userId),
              ),
            ),
          db
            .update(financeSchema.sharedCommitmentMembers)
            .set({ contributedAt: null, expenseTransactionId: null })
            .where(
              and(
                eq(
                  financeSchema.sharedCommitmentMembers.expenseTransactionId,
                  linkedTx.id,
                ),
                eq(financeSchema.sharedCommitmentMembers.userId, userId),
              ),
            ),
        ]
      : linkedTx
        ? [
            db
              .update(transactions)
              .set({ invoiceId: null })
              .where(
                and(
                  eq(transactions.id, linkedTx.id),
                  eq(transactions.userId, userId),
                ),
              ),
          ]
        : []),
  ]);

  return c.json({
    deleted: {
      invoice: 1,
      transaction: linkedTx && canCascadeTransaction ? 1 : 0,
      items: "cascade",
    },
    transactionOrphanedDueToTithe: linkedTx ? !canCascadeTransaction : false,
  });
});

export default invoices;
