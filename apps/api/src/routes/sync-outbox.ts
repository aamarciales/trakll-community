import { Hono } from "hono";
import { eq, desc } from "drizzle-orm";
import type { SyncOutboxItem, SyncOutboxStatus } from "@timeflow/shared";
import { getDb, schema } from "../db/client";
import { requireAuth, type AuthVars } from "../middleware/auth";
import { currentUserId } from "../middleware/user-scope";
import { runOutboxRow } from "../lib/sync-outbox";
import type { PatrimonioIncomePayload } from "../lib/patrimonio-sync";

const syncOutbox = new Hono<{ Bindings: Env; Variables: AuthVars }>();
syncOutbox.use("*", requireAuth);

function toItem(row: typeof schema.syncOutbox.$inferSelect): SyncOutboxItem {
  let label = row.externalId;
  try {
    const payload = JSON.parse(row.payload) as PatrimonioIncomePayload;
    label = payload.concept || label;
  } catch {
    // keep the externalId fallback
  }
  return {
    id: row.id,
    kind: row.kind,
    externalId: row.externalId,
    status: row.status as SyncOutboxStatus,
    attempts: row.attempts,
    lastError: row.lastError,
    syncedAt: row.syncedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    label,
  };
}

syncOutbox.get("/", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const rows = await db
    .select()
    .from(schema.syncOutbox)
    .where(eq(schema.syncOutbox.ownerUserId, userId))
    .orderBy(desc(schema.syncOutbox.updatedAt))
    .limit(50);
  return c.json(rows.map(toItem));
});

syncOutbox.post("/:id/retry", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const id = c.req.param("id");

  const result = await runOutboxRow(c.env, db, userId, id);
  if (result.status === "failed" && result.error === "outbox row not found") {
    return c.json(
      { error: { code: "not_found", message: "Sync row not found" } },
      404,
    );
  }

  const rows = await db
    .select()
    .from(schema.syncOutbox)
    .where(eq(schema.syncOutbox.id, id))
    .limit(1);
  return c.json(toItem(rows[0]!));
});

export default syncOutbox;
