import { and, eq, isNotNull } from "drizzle-orm";
import { financeSchema, type FinanceDb } from "../../db/finance-db";

/** Undo a recorded contribution when its ledger expense is deleted. */
export async function clearSharedCommitmentContributionForTransaction(
  db: FinanceDb,
  userId: string,
  transactionId: number,
) {
  await db
    .update(financeSchema.sharedCommitmentMembers)
    .set({
      contributedAt: null,
      expenseTransactionId: null,
    })
    .where(
      and(
        eq(
          financeSchema.sharedCommitmentMembers.expenseTransactionId,
          transactionId,
        ),
        eq(financeSchema.sharedCommitmentMembers.userId, userId),
      ),
    );
}

/** Fix members still marked contributed after their expense row was removed. */
export async function reconcileStaleSharedContributions(
  db: FinanceDb,
  userId: string,
) {
  const members = await db
    .select()
    .from(financeSchema.sharedCommitmentMembers)
    .where(
      and(
        eq(financeSchema.sharedCommitmentMembers.userId, userId),
        isNotNull(financeSchema.sharedCommitmentMembers.contributedAt),
        isNotNull(financeSchema.sharedCommitmentMembers.expenseTransactionId),
      ),
    );

  for (const member of members) {
    const tx = await db.query.transactions.findFirst({
      where: (t, { eq: eqFn }) =>
        eqFn(t.id, member.expenseTransactionId!),
    });
    if (!tx) {
      await db
        .update(financeSchema.sharedCommitmentMembers)
        .set({
          contributedAt: null,
          expenseTransactionId: null,
        })
        .where(eq(financeSchema.sharedCommitmentMembers.id, member.id));
    }
  }
}
