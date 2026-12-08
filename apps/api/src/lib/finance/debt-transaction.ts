import { and, eq, sql } from "drizzle-orm";
import type { FinanceTransactionCreate } from "@timeflow/shared";
import { financeSchema, type FinanceDb } from "../../db/finance-db";

type DebtPayment = Pick<
  FinanceTransactionCreate,
  "type" | "debtId" | "currency" | "amount" | "capitalAmount" | "interestAmount"
>;

/** Interest is a component of the payment, never another cash movement. */
export function debtPaymentAmounts(payment: DebtPayment) {
  if (payment.type !== "debt_payment") {
    return { debtId: null, capitalAmount: null, interestAmount: null };
  }
  const interestAmount = payment.interestAmount ?? 0;
  const capitalAmount =
    payment.capitalAmount ??
    Math.round((payment.amount - interestAmount) * 100) / 100;
  if (
    capitalAmount < 0 ||
    Math.abs(capitalAmount + interestAmount - payment.amount) > 0.005
  ) {
    throw new Error(
      "Principal and included interest must equal the payment amount",
    );
  }
  return { debtId: payment.debtId ?? null, capitalAmount, interestAmount };
}

const CONFLICT_PATH = "$[FINANCE_WRITE_CONFLICT";

/** SQLite aborts the entire batch on this deliberately invalid JSON path. */
function assertCurrentSnapshot(
  db: FinanceDb,
  condition: ReturnType<typeof sql>,
) {
  return db
    .select({
      valid: sql<number>`case when ${condition} then 1 else json_extract('[0]', ${CONFLICT_PATH}) end`,
    })
    .from(sql`(select 1)`);
}

export function isFinanceWriteConflict(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (
    error.message.includes("FINANCE_WRITE_CONFLICT") ||
    isFinanceWriteConflict(error.cause)
  );
}

/** Two edits/deletes may read the same payment before either batch starts. */
export function assertTransactionUnchanged(
  db: FinanceDb,
  userId: string,
  previous: typeof financeSchema.transactions.$inferSelect,
) {
  const tx = financeSchema.transactions;
  return assertCurrentSnapshot(
    db,
    sql`exists (select 1 from ${tx} where ${tx.id} = ${previous.id} and ${tx.userId} = ${userId}
    and ${tx.updatedAt} = ${previous.updatedAt}
    and ${tx.type} = ${previous.type}
    and ${tx.debtId} is ${previous.debtId}
    and ${tx.amount} = ${previous.amount}
    and ${tx.capitalAmount} is ${previous.capitalAmount}
    and ${tx.interestAmount} is ${previous.interestAmount}
    and ${tx.currency} = ${previous.currency}
    and ${tx.accountId} is ${previous.accountId}
    and ${tx.accountAmount} is ${previous.accountAmount}
    and ${tx.flowDirection} is ${previous.flowDirection}
    and ${tx.invoiceId} is ${previous.invoiceId})`,
  );
}

/** Snapshot guards and deltas run together with the ledger write in one D1 batch. */
export async function debtTransactionUpdates(
  db: FinanceDb,
  userId: string,
  previous?: DebtPayment,
  next?: DebtPayment,
) {
  const deltas = new Map<number, { principal: number; installments: number }>();
  const snapshots = new Map<
    number,
    typeof financeSchema.debts.$inferSelect | undefined
  >();
  for (const [payment, sign] of [
    [previous, 1],
    [next, -1],
  ] as const) {
    if (!payment || payment.type !== "debt_payment" || !payment.debtId)
      continue;
    if (!snapshots.has(payment.debtId)) {
      snapshots.set(
        payment.debtId,
        await db.query.debts.findFirst({
          where: (d, { and, eq }) =>
            and(eq(d.id, payment.debtId!), eq(d.userId, userId)),
        }),
      );
    }
    const debt = snapshots.get(payment.debtId);
    if (!debt) {
      // An older payment may outlive its deleted debt; only new links require it.
      if (sign === -1) throw new Error("Debt not found");
      continue;
    }
    if (sign === -1 && debt.currency !== payment.currency)
      throw new Error("Payment currency must match the debt currency");
    const principal =
      payment.capitalAmount ?? payment.amount - (payment.interestAmount ?? 0);
    const delta = deltas.get(debt.id) ?? { principal: 0, installments: 0 };
    delta.principal += sign * principal;
    delta.installments -= sign;
    if (
      sign === -1 &&
      delta.principal < 0 &&
      debt.currentBalance + delta.principal < -0.005
    ) {
      throw new Error(
        "Principal payment cannot exceed the remaining debt balance",
      );
    }
    deltas.set(debt.id, delta);
  }
  const debt = financeSchema.debts;
  return [...deltas].flatMap(([id, delta]) => {
    const previousDebt = snapshots.get(id)!;
    const guard = assertCurrentSnapshot(
      db,
      sql`exists (select 1 from ${debt} where ${debt.id} = ${id} and ${debt.userId} = ${userId}
      and ${debt.currentBalance} = ${previousDebt.currentBalance}
      and ${debt.paidInstallments} is ${previousDebt.paidInstallments}
      and ${debt.currency} = ${previousDebt.currency}
      and round(${debt.currentBalance} + ${delta.principal}, 2) >= 0)`,
    );
    const update = db
      .update(debt)
      .set({
        currentBalance: sql`round(${debt.currentBalance} + ${delta.principal}, 2)`,
        paidInstallments: sql`max(0, coalesce(${debt.paidInstallments}, 0) + ${delta.installments})`,
        isPaid: sql`(${debt.currentBalance} + ${delta.principal}) <= 0`,
        updatedAt: new Date().toISOString(),
      })
      .where(and(eq(debt.id, id), eq(debt.userId, userId)));
    return [guard, update];
  });
}
