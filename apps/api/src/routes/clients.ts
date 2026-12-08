import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { eq, and, isNull, desc } from "drizzle-orm";
import { clientCreateSchema, clientUpdateSchema } from "@timeflow/shared";
import { getDb, schema } from "../db/client";
import { requireAuth, type AuthVars } from "../middleware/auth";
import { currentUserId } from "../middleware/user-scope";

// Reference implementation of the route pattern: owner-scoped queries +
// zValidator on every input. Copy this shape for projects/time-entries/invoices.
const clients = new Hono<{ Bindings: Env; Variables: AuthVars }>();

clients.use("*", requireAuth);

clients.get("/", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const rows = await db
    .select()
    .from(schema.clients)
    .where(
      and(
        eq(schema.clients.ownerUserId, userId),
        isNull(schema.clients.archivedAt),
      ),
    )
    .orderBy(desc(schema.clients.createdAt));
  return c.json(rows);
});

clients.post("/", zValidator("json", clientCreateSchema), async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const input = c.req.valid("json");
  const now = Date.now();
  const row = {
    id: crypto.randomUUID(),
    ownerUserId: userId, // from the verified token, never the body
    name: input.name,
    email: input.email ?? null,
    address: input.address ?? null,
    currency: input.currency,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  await db.insert(schema.clients).values(row);
  return c.json(row, 201);
});

clients.patch("/:id", zValidator("json", clientUpdateSchema), async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const id = c.req.param("id");
  const input = c.req.valid("json");
  const updated = await db
    .update(schema.clients)
    .set({ ...input, updatedAt: Date.now() })
    .where(
      and(eq(schema.clients.id, id), eq(schema.clients.ownerUserId, userId)),
    )
    .returning();
  if (updated.length === 0) {
    return c.json(
      { error: { code: "not_found", message: "Client not found" } },
      404,
    );
  }
  return c.json(updated[0]);
});

// Soft delete (archive). Hard deletes are not part of v1.
clients.delete("/:id", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const id = c.req.param("id");
  await db
    .update(schema.clients)
    .set({ archivedAt: Date.now(), updatedAt: Date.now() })
    .where(
      and(eq(schema.clients.id, id), eq(schema.clients.ownerUserId, userId)),
    );
  return c.body(null, 204);
});

export default clients;
