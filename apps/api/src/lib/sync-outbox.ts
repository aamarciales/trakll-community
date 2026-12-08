import { and, eq } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import {
  syncPatrimonioIncomePaid,
  type PatrimonioIncomePayload,
  type PatrimonioSyncResult,
} from "./patrimonio-sync";

type Db = ReturnType<typeof getDb>;

/**
 * Record the sync intent before running it, then persist the outcome.
 * The row survives Worker eviction and secret desyncs — a failed sync is a
 * visible, retryable row instead of a lost console.error.
 */
export async function recordAndRunInvoicePaidSync(
  env: Env,
  db: Db,
  userId: string,
  payload: PatrimonioIncomePayload,
): Promise<PatrimonioSyncResult> {
  const now = Date.now();

  // Re-paying a cancelled-then-paid invoice reuses its row instead of
  // accumulating duplicates for the same invoice.
  const existing = await db
    .select({ id: schema.syncOutbox.id })
    .from(schema.syncOutbox)
    .where(
      and(
        eq(schema.syncOutbox.ownerUserId, userId),
        eq(schema.syncOutbox.kind, "invoice_paid"),
        eq(schema.syncOutbox.externalId, payload.externalId),
      ),
    )
    .limit(1);

  let rowId = existing[0]?.id;
  if (rowId) {
    await db
      .update(schema.syncOutbox)
      .set({
        payload: JSON.stringify(payload),
        status: "pending",
        updatedAt: now,
      })
      .where(eq(schema.syncOutbox.id, rowId));
  } else {
    rowId = crypto.randomUUID();
    await db.insert(schema.syncOutbox).values({
      id: rowId,
      ownerUserId: userId,
      kind: "invoice_paid",
      externalId: payload.externalId,
      payload: JSON.stringify(payload),
      status: "pending",
      attempts: 0,
      lastError: null,
      syncedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  return runOutboxRow(env, db, userId, rowId);
}

/** Run (or re-run) one outbox row and persist the outcome. Owner-scoped. */
export async function runOutboxRow(
  env: Env,
  db: Db,
  userId: string,
  rowId: string,
): Promise<PatrimonioSyncResult> {
  const rows = await db
    .select()
    .from(schema.syncOutbox)
    .where(
      and(
        eq(schema.syncOutbox.id, rowId),
        eq(schema.syncOutbox.ownerUserId, userId),
      ),
    )
    .limit(1);
  const row = rows[0];
  if (!row) return { status: "failed", error: "outbox row not found" };

  const payload = JSON.parse(row.payload) as PatrimonioIncomePayload;
  const result = await syncPatrimonioIncomePaid(env, payload);
  const now = Date.now();

  await db
    .update(schema.syncOutbox)
    .set({
      status: result.status,
      attempts: row.attempts + 1,
      lastError:
        result.status === "failed"
          ? result.error
          : result.status === "skipped"
            ? result.reason
            : null,
      syncedAt: result.status === "synced" ? now : null,
      updatedAt: now,
    })
    .where(eq(schema.syncOutbox.id, rowId));

  return result;
}
