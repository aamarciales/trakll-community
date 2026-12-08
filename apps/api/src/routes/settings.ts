import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { eq } from "drizzle-orm";
import { appSettingsSchema, defaultAppSettings } from "@timeflow/shared";
import { getDb, schema } from "../db/client";
import { requireAuth, type AuthVars } from "../middleware/auth";
import { currentUserId } from "../middleware/user-scope";

// One settings row per owner. The row stores a JSON blob; the shared zod
// schema is the contract — re-parsing on read merges defaults for settings
// added after the row was written.
const settings = new Hono<{ Bindings: Env; Variables: AuthVars }>();

settings.use("*", requireAuth);

settings.get("/", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const rows = await db
    .select()
    .from(schema.settings)
    .where(eq(schema.settings.ownerUserId, userId));
  const row = rows[0];
  if (!row) return c.json({ settings: defaultAppSettings(), exists: false });

  const parsed = appSettingsSchema.safeParse(JSON.parse(row.data));
  return c.json({
    settings: parsed.success ? parsed.data : defaultAppSettings(),
    exists: true,
  });
});

settings.put("/", zValidator("json", appSettingsSchema), async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const input = c.req.valid("json");
  const now = Date.now();
  await db
    .insert(schema.settings)
    .values({
      ownerUserId: userId,
      data: JSON.stringify(input),
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: schema.settings.ownerUserId,
      set: { data: JSON.stringify(input), updatedAt: now },
    });
  return c.json({ settings: input, exists: true });
});

export default settings;
