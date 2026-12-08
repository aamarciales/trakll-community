import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { eq, and, isNull, desc } from "drizzle-orm";
import { projectCreateSchema, projectUpdateSchema } from "@timeflow/shared";
import { getDb, schema } from "../db/client";
import { requireAuth, type AuthVars } from "../middleware/auth";
import { currentUserId } from "../middleware/user-scope";

const projects = new Hono<{ Bindings: Env; Variables: AuthVars }>();

projects.use("*", requireAuth);

projects.get("/", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const rows = await db
    .select({
      id: schema.projects.id,
      ownerUserId: schema.projects.ownerUserId,
      clientId: schema.projects.clientId,
      name: schema.projects.name,
      color: schema.projects.color,
      hourlyRateCents: schema.projects.hourlyRateCents,
      billable: schema.projects.billable,
      budgetHours: schema.projects.budgetHours,
      archivedAt: schema.projects.archivedAt,
      createdAt: schema.projects.createdAt,
      updatedAt: schema.projects.updatedAt,
      clientName: schema.clients.name,
      clientCurrency: schema.clients.currency,
    })
    .from(schema.projects)
    .innerJoin(schema.clients, eq(schema.projects.clientId, schema.clients.id))
    .where(
      and(
        eq(schema.projects.ownerUserId, userId),
        isNull(schema.projects.archivedAt),
      ),
    )
    .orderBy(desc(schema.projects.createdAt));
  return c.json(rows);
});

projects.post("/", zValidator("json", projectCreateSchema), async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const input = c.req.valid("json");

  const client = await db
    .select({
      id: schema.clients.id,
      name: schema.clients.name,
      currency: schema.clients.currency,
    })
    .from(schema.clients)
    .where(
      and(
        eq(schema.clients.id, input.clientId),
        eq(schema.clients.ownerUserId, userId),
        isNull(schema.clients.archivedAt),
      ),
    )
    .limit(1);
  if (client.length === 0) {
    return c.json(
      { error: { code: "not_found", message: "Client not found" } },
      404,
    );
  }

  const now = Date.now();
  const row = {
    id: crypto.randomUUID(),
    ownerUserId: userId,
    clientId: input.clientId,
    name: input.name,
    color: input.color,
    hourlyRateCents: input.hourlyRateCents,
    billable: input.billable,
    budgetHours: input.budgetHours ?? null,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  await db.insert(schema.projects).values(row);
  return c.json(
    {
      ...row,
      clientName: client[0]!.name,
      clientCurrency: client[0]!.currency,
    },
    201,
  );
});

projects.patch("/:id", zValidator("json", projectUpdateSchema), async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const id = c.req.param("id");
  const input = c.req.valid("json");

  if (input.clientId) {
    const client = await db
      .select({ id: schema.clients.id })
      .from(schema.clients)
      .where(
        and(
          eq(schema.clients.id, input.clientId),
          eq(schema.clients.ownerUserId, userId),
          isNull(schema.clients.archivedAt),
        ),
      )
      .limit(1);
    if (client.length === 0) {
      return c.json(
        { error: { code: "not_found", message: "Client not found" } },
        404,
      );
    }
  }

  const updated = await db
    .update(schema.projects)
    .set({ ...input, updatedAt: Date.now() })
    .where(
      and(eq(schema.projects.id, id), eq(schema.projects.ownerUserId, userId)),
    )
    .returning();
  if (updated.length === 0) {
    return c.json(
      { error: { code: "not_found", message: "Project not found" } },
      404,
    );
  }
  return c.json(updated[0]);
});

projects.delete("/:id", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const id = c.req.param("id");
  await db
    .update(schema.projects)
    .set({ archivedAt: Date.now(), updatedAt: Date.now() })
    .where(
      and(eq(schema.projects.id, id), eq(schema.projects.ownerUserId, userId)),
    );
  return c.body(null, 204);
});

export default projects;
