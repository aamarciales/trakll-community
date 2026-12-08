import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { eq, and, or, desc } from "drizzle-orm";
import { connectionInviteSchema } from "@timeflow/shared";
import { financeSchema, getFinanceDb } from "../../db/finance-db";
import { requireAuth, type AuthVars } from "../../middleware/auth";
import { currentUserId } from "../../middleware/user-scope";
import {
  resolveUserDisplayName,
  resolveUserEmail,
  resolveUserIdByEmail,
} from "../../lib/finance/user-email";

const connections = new Hono<{ Bindings: Env; Variables: AuthVars }>();
connections.use("*", requireAuth);

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

connections.get("/", async (c) => {
  const userId = currentUserId(c);
  const db = getFinanceDb(c.env.DB);
  const myEmail = await resolveUserEmail(
    c.env,
    userId,
    c.req.header("x-dev-email"),
  );

  const conditions = [
    eq(financeSchema.connections.fromUserId, userId),
    eq(financeSchema.connections.toUserId, userId),
  ];
  if (myEmail) {
    conditions.push(
      and(
        eq(financeSchema.connections.inviteEmail, myEmail),
        eq(financeSchema.connections.status, "pending"),
      )!,
    );
  }

  const rows = await db
    .select()
    .from(financeSchema.connections)
    .where(or(...conditions))
    .orderBy(desc(financeSchema.connections.createdAt));

  const result = await Promise.all(
    rows.map(async (row) => {
      let direction: "outgoing" | "incoming" | "connected" = "outgoing";
      let displayName = row.inviteEmail;

      if (row.status === "accepted" && row.toUserId) {
        direction = "connected";
        const peerId =
          row.fromUserId === userId ? row.toUserId : row.fromUserId;
        displayName = await resolveUserDisplayName(c.env, peerId);
      } else if (
        row.status === "pending" &&
        row.fromUserId !== userId &&
        myEmail &&
        row.inviteEmail === myEmail
      ) {
        direction = "incoming";
        displayName = await resolveUserDisplayName(c.env, row.fromUserId);
      } else if (row.fromUserId === userId) {
        direction = "outgoing";
        displayName = row.inviteEmail;
      }

      return {
        id: row.id,
        fromUserId: row.fromUserId,
        toUserId: row.toUserId,
        inviteEmail: row.inviteEmail,
        status: row.status,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        displayName,
        direction,
      };
    }),
  );

  return c.json(result);
});

connections.post("/", zValidator("json", connectionInviteSchema), async (c) => {
  const userId = currentUserId(c);
  const body = c.req.valid("json");
  const email = normalizeEmail(body.email);
  const db = getFinanceDb(c.env.DB);
  const now = new Date().toISOString();

  const myEmail = await resolveUserEmail(
    c.env,
    userId,
    c.req.header("x-dev-email"),
  );
  if (myEmail && myEmail === email) {
    return c.json(
      { error: { code: "validation", message: "Cannot invite yourself" } },
      400,
    );
  }

  const existing = await db
    .select({ id: financeSchema.connections.id })
    .from(financeSchema.connections)
    .where(
      and(
        eq(financeSchema.connections.fromUserId, userId),
        eq(financeSchema.connections.inviteEmail, email),
        or(
          eq(financeSchema.connections.status, "pending"),
          eq(financeSchema.connections.status, "accepted"),
        ),
      ),
    )
    .limit(1);

  if (existing.length > 0) {
    return c.json(
      {
        error: {
          code: "conflict",
          message: "An invite or connection already exists for this email",
        },
      },
      409,
    );
  }

  const inviteeUserId = await resolveUserIdByEmail(c.env, email);
  if (!inviteeUserId) {
    return c.json(
      {
        error: {
          code: "not_found",
          message: "No trakll account exists for this email",
        },
      },
      404,
    );
  }
  if (inviteeUserId === userId) {
    return c.json(
      { error: { code: "validation", message: "Cannot invite yourself" } },
      400,
    );
  }

  const inserted = await db
    .insert(financeSchema.connections)
    .values({
      fromUserId: userId,
      toUserId: null,
      inviteEmail: email,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  const row = inserted[0]!;
  return c.json(
    {
      id: row.id,
      fromUserId: row.fromUserId,
      toUserId: row.toUserId,
      inviteEmail: row.inviteEmail,
      status: row.status,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      displayName: row.inviteEmail,
      direction: "outgoing" as const,
    },
    201,
  );
});

connections.post("/:id/accept", async (c) => {
  const userId = currentUserId(c);
  const id = parseInt(c.req.param("id"), 10);
  const db = getFinanceDb(c.env.DB);
  const now = new Date().toISOString();
  const myEmail = await resolveUserEmail(
    c.env,
    userId,
    c.req.header("x-dev-email"),
  );

  const rows = await db
    .select()
    .from(financeSchema.connections)
    .where(eq(financeSchema.connections.id, id))
    .limit(1);

  if (rows.length === 0) {
    return c.json({ error: { code: "not_found", message: "Invite not found" } }, 404);
  }

  const row = rows[0]!;
  if (row.status !== "pending") {
    return c.json(
      { error: { code: "conflict", message: "Invite is no longer pending" } },
      409,
    );
  }

  const isInvitee =
    (myEmail && row.inviteEmail === myEmail) || row.toUserId === userId;
  if (!isInvitee) {
    return c.json({ error: { code: "forbidden", message: "Not your invite" } }, 403);
  }

  const updated = await db
    .update(financeSchema.connections)
    .set({
      toUserId: userId,
      status: "accepted",
      updatedAt: now,
    })
    .where(eq(financeSchema.connections.id, id))
    .returning();

  const conn = updated[0]!;
  return c.json({
    id: conn.id,
    fromUserId: conn.fromUserId,
    toUserId: conn.toUserId,
    inviteEmail: conn.inviteEmail,
    status: conn.status,
    createdAt: conn.createdAt,
    updatedAt: conn.updatedAt,
    displayName: await resolveUserDisplayName(c.env, conn.fromUserId),
    direction: "connected" as const,
  });
});

connections.post("/:id/decline", async (c) => {
  const userId = currentUserId(c);
  const id = parseInt(c.req.param("id"), 10);
  const db = getFinanceDb(c.env.DB);
  const now = new Date().toISOString();
  const myEmail = await resolveUserEmail(
    c.env,
    userId,
    c.req.header("x-dev-email"),
  );

  const rows = await db
    .select()
    .from(financeSchema.connections)
    .where(eq(financeSchema.connections.id, id))
    .limit(1);

  if (rows.length === 0) {
    return c.json({ error: { code: "not_found", message: "Invite not found" } }, 404);
  }

  const row = rows[0]!;
  if (row.status !== "pending") {
    return c.json(
      { error: { code: "conflict", message: "Invite is no longer pending" } },
      409,
    );
  }

  const isInvitee =
    (myEmail && row.inviteEmail === myEmail) || row.toUserId === userId;
  if (!isInvitee) {
    return c.json({ error: { code: "forbidden", message: "Not your invite" } }, 403);
  }

  const updated = await db
    .update(financeSchema.connections)
    .set({ status: "declined", updatedAt: now })
    .where(eq(financeSchema.connections.id, id))
    .returning();

  return c.json(updated[0]);
});

connections.delete("/:id", async (c) => {
  const userId = currentUserId(c);
  const id = parseInt(c.req.param("id"), 10);
  const db = getFinanceDb(c.env.DB);

  const rows = await db
    .select()
    .from(financeSchema.connections)
    .where(eq(financeSchema.connections.id, id))
    .limit(1);

  if (rows.length === 0) {
    return c.json({ error: { code: "not_found", message: "Invite not found" } }, 404);
  }

  const row = rows[0]!;
  if (row.fromUserId !== userId) {
    return c.json({ error: { code: "forbidden", message: "Not your invite" } }, 403);
  }
  if (row.status !== "pending") {
    return c.json(
      { error: { code: "conflict", message: "Only pending invites can be cancelled" } },
      409,
    );
  }

  await db
    .delete(financeSchema.connections)
    .where(eq(financeSchema.connections.id, id));

  return c.body(null, 204);
});

export default connections;
