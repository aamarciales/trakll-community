import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { eq, and, isNull, desc } from "drizzle-orm";
import { activityCreateSchema, activityUpdateSchema } from "@timeflow/shared";
import { getDb, schema } from "../db/client";
import { requireAuth, type AuthVars } from "../middleware/auth";
import { currentUserId } from "../middleware/user-scope";

const activities = new Hono<{ Bindings: Env; Variables: AuthVars }>();

activities.use("*", requireAuth);

activities.get("/", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const rows = await db
    .select()
    .from(schema.activities)
    .where(
      and(
        eq(schema.activities.ownerUserId, userId),
        isNull(schema.activities.archivedAt),
      ),
    )
    .orderBy(desc(schema.activities.createdAt));
  return c.json(rows);
});

activities.post("/", zValidator("json", activityCreateSchema), async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const input = c.req.valid("json");
  const now = Date.now();
  const row = {
    id: crypto.randomUUID(),
    ownerUserId: userId,
    name: input.name,
    color: input.color,
    weeklyGoalSeconds: input.weeklyGoalSeconds ?? null,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  await db.insert(schema.activities).values(row);
  return c.json(row, 201);
});

activities.patch(
  "/:id",
  zValidator("json", activityUpdateSchema),
  async (c) => {
    const db = getDb(c.env.DB);
    const userId = currentUserId(c);
    const id = c.req.param("id");
    const input = c.req.valid("json");
    const now = Date.now();

    const updated = await db
      .update(schema.activities)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.color !== undefined ? { color: input.color } : {}),
        ...(input.weeklyGoalSeconds !== undefined
          ? { weeklyGoalSeconds: input.weeklyGoalSeconds }
          : {}),
        updatedAt: now,
      })
      .where(
        and(
          eq(schema.activities.id, id),
          eq(schema.activities.ownerUserId, userId),
        ),
      )
      .returning();

    if (updated.length === 0) {
      return c.json(
        { error: { code: "not_found", message: "Activity not found" } },
        404,
      );
    }
    return c.json(updated[0]);
  },
);

activities.delete("/:id", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const id = c.req.param("id");
  const now = Date.now();

  const updated = await db
    .update(schema.activities)
    .set({ archivedAt: now, updatedAt: now })
    .where(
      and(
        eq(schema.activities.id, id),
        eq(schema.activities.ownerUserId, userId),
        isNull(schema.activities.archivedAt),
      ),
    )
    .returning();

  if (updated.length === 0) {
    return c.json(
      { error: { code: "not_found", message: "Activity not found" } },
      404,
    );
  }
  return c.body(null, 204);
});

export default activities;
