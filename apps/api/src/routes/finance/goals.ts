import { Hono } from "hono";
import { eq, and } from "drizzle-orm";
import { financeSchema, getFinanceDb } from "../../db/finance-db";
import { requireAuth, type AuthVars } from "../../middleware/auth";
import { currentUserId } from "../../middleware/user-scope";

const goals = new Hono<{ Bindings: Env; Variables: AuthVars }>();
goals.use("*", requireAuth);

goals.get("/", async (c) => {
  const userId = currentUserId(c);
  const db = getFinanceDb(c.env.DB);
  const results = await db.query.goals.findMany({
    where: (g, { eq }) => eq(g.userId, userId),
  });
  return c.json(results);
});

goals.post("/", async (c) => {
  const userId = currentUserId(c);
  const body = await c.req.json();
  const db = getFinanceDb(c.env.DB);

  const result = await db
    .insert(financeSchema.goals)
    .values({
      name: body.name,
      description: body.description ?? null,
      targetAmount: body.targetAmount,
      currentAmount: body.currentAmount ?? 0,
      monthlyContribution: body.monthlyContribution ?? null,
      targetDate: body.targetDate ?? null,
      currency: body.currency,
      color: body.color,
      iconKey: body.iconKey,
      userId,
      createdAt: new Date().toISOString(),
    })
    .returning();

  return c.json(result[0]);
});

goals.put("/:id", async (c) => {
  const userId = currentUserId(c);
  const id = parseInt(c.req.param("id"), 10);
  const body = await c.req.json();
  const db = getFinanceDb(c.env.DB);

  const updates: Record<string, unknown> = {};
  const allowedFields = [
    "name",
    "description",
    "targetAmount",
    "currentAmount",
    "monthlyContribution",
    "targetDate",
    "currency",
    "color",
    "iconKey",
  ];
  for (const key of allowedFields) {
    if (body[key] !== undefined) updates[key] = body[key];
  }

  const result = await db
    .update(financeSchema.goals)
    .set(updates)
    .where(
      and(
        eq(financeSchema.goals.id, id),
        eq(financeSchema.goals.userId, userId),
      ),
    )
    .returning();

  return c.json(result[0]);
});

goals.delete("/:id", async (c) => {
  const userId = currentUserId(c);
  const id = parseInt(c.req.param("id"), 10);
  const db = getFinanceDb(c.env.DB);

  await db
    .delete(financeSchema.goals)
    .where(
      and(
        eq(financeSchema.goals.id, id),
        eq(financeSchema.goals.userId, userId),
      ),
    );

  return c.json({ success: true });
});

export default goals;
