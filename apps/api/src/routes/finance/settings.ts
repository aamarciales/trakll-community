import { Hono } from "hono";
import { eq, and } from "drizzle-orm";
import { financeSchema, getFinanceDb } from "../../db/finance-db";
import { requireAuth, type AuthVars } from "../../middleware/auth";
import { currentUserId } from "../../middleware/user-scope";

const settings = new Hono<{ Bindings: Env; Variables: AuthVars }>();
settings.use("*", requireAuth);

settings.get("/", async (c) => {
  const userId = currentUserId(c);
  const db = getFinanceDb(c.env.DB);
  const results = await db.query.settings.findMany({
    where: (s, { eq }) => eq(s.userId, userId),
  });
  return c.json(results);
});

settings.get("/:key", async (c) => {
  const userId = currentUserId(c);
  const key = c.req.param("key");
  const db = getFinanceDb(c.env.DB);

  const result = await db.query.settings.findFirst({
    where: (s, { eq, and }) => and(eq(s.userId, userId), eq(s.key, key)),
  });

  return c.json(result ? result.value : null);
});

settings.put("/:key", async (c) => {
  const userId = currentUserId(c);
  const key = c.req.param("key");
  const body = await c.req.json();
  const db = getFinanceDb(c.env.DB);

  const existing = await db.query.settings.findFirst({
    where: (s, { eq, and }) => and(eq(s.userId, userId), eq(s.key, key)),
  });

  if (existing) {
    await db
      .update(financeSchema.settings)
      .set({ value: body })
      .where(
        and(
          eq(financeSchema.settings.userId, userId),
          eq(financeSchema.settings.key, key),
        ),
      );
  } else {
    await db.insert(financeSchema.settings).values({
      userId,
      key,
      value: body,
    });
  }

  return c.json({ success: true });
});

export default settings;
