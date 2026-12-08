import { eq, and, or } from "drizzle-orm";
import type { FinanceDb } from "../../db/finance-db";
import { financeSchema } from "../../db/finance-db";

/** True when an accepted connection exists between two user ids. */
export async function usersAreConnected(
  db: FinanceDb,
  userA: string,
  userB: string,
): Promise<boolean> {
  if (userA === userB) return true;
  const rows = await db
    .select({ id: financeSchema.connections.id })
    .from(financeSchema.connections)
    .where(
      and(
        eq(financeSchema.connections.status, "accepted"),
        or(
          and(
            eq(financeSchema.connections.fromUserId, userA),
            eq(financeSchema.connections.toUserId, userB),
          ),
          and(
            eq(financeSchema.connections.fromUserId, userB),
            eq(financeSchema.connections.toUserId, userA),
          ),
        ),
      ),
    )
    .limit(1);
  return rows.length > 0;
}

export async function assertAllMembersConnected(
  db: FinanceDb,
  creatorId: string,
  memberUserIds: string[],
): Promise<boolean> {
  for (const memberId of memberUserIds) {
    if (memberId === creatorId) continue;
    const ok = await usersAreConnected(db, creatorId, memberId);
    if (!ok) return false;
  }
  return true;
}
