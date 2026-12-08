import { Hono } from "hono";
import { eq, and } from "drizzle-orm";
import { financeSchema, getFinanceDb } from "../../db/finance-db";
import { requireAuth, type AuthVars } from "../../middleware/auth";
import { currentUserId } from "../../middleware/user-scope";

const debts = new Hono<{ Bindings: Env; Variables: AuthVars }>();
debts.use("*", requireAuth);

debts.get("/", async (c) => {
  const userId = currentUserId(c);
  const db = getFinanceDb(c.env.DB);
  const results = await db.query.debts.findMany({
    where: (d, { eq }) => eq(d.userId, userId),
  });
  return c.json(results);
});

debts.post("/", async (c) => {
  const userId = currentUserId(c);
  const body = await c.req.json();
  const db = getFinanceDb(c.env.DB);

  const result = await db
    .insert(financeSchema.debts)
    .values({
      name: body.name,
      creditor: body.creditor,
      type: body.type,
      originalAmount: body.originalAmount,
      currentBalance: body.currentBalance,
      currency: body.currency,
      interestRate: body.interestRate ?? null,
      monthlyPayment: body.monthlyPayment ?? null,
      totalInstallments: body.totalInstallments ?? 0,
      paidInstallments: body.paidInstallments ?? 0,
      nextPaymentDate: body.nextPaymentDate ?? null,
      notes: body.notes ?? null,
      isPaid: body.isPaid ?? false,
      userId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    .returning();

  return c.json(result[0]);
});

debts.put("/:id", async (c) => {
  const userId = currentUserId(c);
  const id = parseInt(c.req.param("id"), 10);
  const body = await c.req.json();
  const db = getFinanceDb(c.env.DB);

  const updates: Record<string, unknown> = {
    updatedAt: new Date().toISOString(),
  };
  const allowedFields = [
    "name",
    "creditor",
    "type",
    "originalAmount",
    "currentBalance",
    "currency",
    "interestRate",
    "monthlyPayment",
    "totalInstallments",
    "paidInstallments",
    "nextPaymentDate",
    "notes",
    "isPaid",
  ];
  for (const key of allowedFields) {
    if (body[key] !== undefined) updates[key] = body[key];
  }

  const result = await db
    .update(financeSchema.debts)
    .set(updates)
    .where(
      and(
        eq(financeSchema.debts.id, id),
        eq(financeSchema.debts.userId, userId),
      ),
    )
    .returning();

  return c.json(result[0]);
});

debts.delete("/:id", async (c) => {
  const userId = currentUserId(c);
  const id = parseInt(c.req.param("id"), 10);
  const db = getFinanceDb(c.env.DB);

  await db
    .delete(financeSchema.debts)
    .where(
      and(
        eq(financeSchema.debts.id, id),
        eq(financeSchema.debts.userId, userId),
      ),
    );

  return c.json({ success: true });
});

export default debts;
