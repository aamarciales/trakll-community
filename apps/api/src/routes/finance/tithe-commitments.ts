import { Hono } from "hono";
import { eq, and, sql } from "drizzle-orm";
import { titheCents } from "@timeflow/shared";
import { financeSchema, getFinanceDb } from "../../db/finance-db";
import { requireAuth, type AuthVars } from "../../middleware/auth";
import { currentUserId } from "../../middleware/user-scope";

const titheCommitments = new Hono<{ Bindings: Env; Variables: AuthVars }>();
titheCommitments.use("*", requireAuth);

async function listCommitments(d1: D1Database, userId: string) {
  const db = getFinanceDb(d1);
  const rows = await db
    .select({
      commitment: financeSchema.titheCommitments,
      income: financeSchema.transactions,
    })
    .from(financeSchema.titheCommitments)
    .leftJoin(
      financeSchema.transactions,
      and(
        eq(
          financeSchema.transactions.id,
          financeSchema.titheCommitments.incomeTransactionId,
        ),
        eq(financeSchema.transactions.userId, userId),
      ),
    )
    .where(eq(financeSchema.titheCommitments.userId, userId))
    .orderBy(sql`${financeSchema.titheCommitments.date} DESC`);
  const links = await db
    .select({
      commitmentId: financeSchema.commitmentPayments.commitmentId,
      amountUsd: financeSchema.commitmentPayments.amountUsd,
    })
    .from(financeSchema.commitmentPayments)
    .innerJoin(
      financeSchema.tithePayments,
      and(
        eq(
          financeSchema.tithePayments.id,
          financeSchema.commitmentPayments.paymentId,
        ),
        eq(financeSchema.tithePayments.userId, userId),
      ),
    )
    .innerJoin(
      financeSchema.titheCommitments,
      and(
        eq(
          financeSchema.titheCommitments.id,
          financeSchema.commitmentPayments.commitmentId,
        ),
        eq(financeSchema.titheCommitments.userId, userId),
      ),
    );
  return rows.map(({ commitment: cm, income }) => {
    const paidCents = links
      .filter((l) => l.commitmentId === cm.id)
      .reduce((sum, l) => sum + titheCents(l.amountUsd), 0);
    // Keep explicit historical completions; old debt is simply an unpaid commitment.
    const status =
      cm.status === "paid" || paidCents >= titheCents(cm.totalAmount)
        ? "paid"
        : paidCents > 0
          ? "partial"
          : "pending";
    return {
      ...cm,
      status,
      amountPaidUsd: paidCents / 100,
      incomeConcept: income?.concept ?? "",
      incomeCategory: income?.categoryId ?? 0,
      incomeCurrency: income?.currency ?? cm.incomeCurrency,
      incomeOriginalAmount: income?.amount ?? cm.incomeAmount,
    };
  });
}

titheCommitments.get("/", async (c) => {
  const rows = await listCommitments(c.env.DB, currentUserId(c));
  const status = c.req.query("status");
  return c.json(status ? rows.filter((row) => row.status === status) : rows);
});

titheCommitments.get("/pending-summary", async (c) => {
  const rows = await listCommitments(c.env.DB, currentUserId(c));
  const unpaid = rows.filter((row) => row.status !== "paid");
  return c.json({
    totalPending:
      unpaid.reduce(
        (sum, row) =>
          sum +
          Math.max(
            0,
            titheCents(row.totalAmount) - titheCents(row.amountPaidUsd),
          ),
        0,
      ) / 100,
    pendingCount: unpaid.length,
    totalPaid:
      rows.reduce((sum, row) => sum + titheCents(row.amountPaidUsd), 0) / 100,
    totalDebt: 0,
    debtCount: 0,
  });
});

titheCommitments.delete("/:id", async (c) => {
  const userId = currentUserId(c);
  const id = Number(c.req.param("id"));
  // Paid history may only be undone through its payment, never silently discarded.
  const result = await c.env.DB.prepare(
    `DELETE FROM finance_tithe_commitments AS cm WHERE cm.user_id=?1 AND cm.id=?2
    AND NOT EXISTS (SELECT 1 FROM finance_commitment_payments cp JOIN finance_tithe_payments p ON p.id=cp.payment_id AND p.user_id=?1 WHERE cp.commitment_id=cm.id) RETURNING id`,
  )
    .bind(userId, id)
    .all();
  if (!result.results.length)
    return c.json(
      {
        error: {
          code: "commitment_has_payments",
          message:
            "No se puede eliminar: el compromiso tiene abonos o ya no existe.",
        },
      },
      409,
    );
  return c.json({ success: true });
});

export default titheCommitments;
