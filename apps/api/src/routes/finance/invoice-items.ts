import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { financeSchema, getFinanceDb } from "../../db/finance-db";
import { requireAuth, type AuthVars } from "../../middleware/auth";
import { currentUserId } from "../../middleware/user-scope";

const invoiceItems = new Hono<{ Bindings: Env; Variables: AuthVars }>();
invoiceItems.use("*", requireAuth);

invoiceItems.get("/", async (c) => {
  const userId = currentUserId(c);
  const db = getFinanceDb(c.env.DB);

  const userInvoices = await db.query.invoices.findMany({
    where: (i, { eq }) => eq(i.userId, userId),
    columns: { id: true },
  });
  const invoiceIds = userInvoices.map((i) => i.id);

  if (invoiceIds.length === 0) return c.json([]);

  const results = await db.query.invoiceItems.findMany();
  const filtered = results.filter((item) =>
    invoiceIds.includes(item.invoiceId),
  );

  return c.json(filtered);
});

invoiceItems.post("/", async (c) => {
  const userId = currentUserId(c);
  void userId;
  const body = await c.req.json();
  const db = getFinanceDb(c.env.DB);

  const result = await db
    .insert(financeSchema.invoiceItems)
    .values({
      ...body,
    })
    .returning();

  return c.json(result[0]);
});

invoiceItems.put("/:id", async (c) => {
  const id = parseInt(c.req.param("id"), 10);
  const body = await c.req.json();
  const db = getFinanceDb(c.env.DB);

  const result = await db
    .update(financeSchema.invoiceItems)
    .set({
      ...body,
    })
    .where(eq(financeSchema.invoiceItems.id, id))
    .returning();

  return c.json(result[0]);
});

invoiceItems.delete("/:id", async (c) => {
  const id = parseInt(c.req.param("id"), 10);
  const db = getFinanceDb(c.env.DB);

  await db
    .delete(financeSchema.invoiceItems)
    .where(eq(financeSchema.invoiceItems.id, id));

  return c.json({ success: true });
});

export default invoiceItems;
