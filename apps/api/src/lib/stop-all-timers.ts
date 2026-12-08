import { eq, and, isNull, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { schema } from "../db/client";

/** End time for stop: freeze at pause point; floor at startedAt + 1s. */
export function computeTimerEndedAt(
  startedAt: number,
  pausedAt: number | null,
  now: number,
): number {
  return Math.max(pausedAt ?? now, startedAt + 1000);
}

/** Stop any running work timer before starting another timer (work or personal). */
export async function stopRunningWorkEntries(
  db: Db,
  userId: string,
  now: number,
) {
  await db
    .update(schema.timeEntries)
    .set({
      endedAt: sql`MAX(COALESCE(${schema.timeEntries.pausedAt}, ${now}), ${schema.timeEntries.startedAt} + 1000)`,
      pausedAt: null,
      updatedAt: now,
    })
    .where(
      and(
        eq(schema.timeEntries.ownerUserId, userId),
        isNull(schema.timeEntries.endedAt),
      ),
    );
}

/** Stop any running personal activity timer. */
export async function stopRunningActivityEntries(
  db: Db,
  userId: string,
  now: number,
) {
  await db
    .update(schema.activityEntries)
    .set({
      endedAt: sql`MAX(COALESCE(${schema.activityEntries.pausedAt}, ${now}), ${schema.activityEntries.startedAt} + 1000)`,
      pausedAt: null,
      updatedAt: now,
    })
    .where(
      and(
        eq(schema.activityEntries.ownerUserId, userId),
        isNull(schema.activityEntries.endedAt),
      ),
    );
}

/** Only one timer globally — work or personal. */
export async function stopAllRunningTimers(
  db: Db,
  userId: string,
  now: number,
) {
  await stopRunningWorkEntries(db, userId, now);
  await stopRunningActivityEntries(db, userId, now);
}
