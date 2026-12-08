import { zValidator } from "@hono/zod-validator";
import {
  financeTransactionReconciliationSchema,
  financeTransferMatchCreateSchema,
  financeTransferMatchUpdateSchema,
} from "@timeflow/shared";
import { and, eq } from "drizzle-orm";
import { Hono } from "hono";
import {
  financeSchema,
  getFinanceDb,
  type FinanceDb,
} from "../../db/finance-db";
import { transferConfidence } from "../../lib/finance/statement-import";
import { requireAuth, type AuthVars } from "../../middleware/auth";
import { currentUserId } from "../../middleware/user-scope";

const reconciliation = new Hono<{ Bindings: Env; Variables: AuthVars }>();
reconciliation.use("*", requireAuth);

function directionOf(transaction: {
  type: string;
  flowDirection: "inflow" | "outflow" | null;
}): "inflow" | "outflow" | null {
  return (
    transaction.flowDirection ??
    (transaction.type === "income"
      ? "inflow"
      : transaction.type === "transfer"
        ? null
        : "outflow")
  );
}

async function refreshPendingCount(
  db: FinanceDb,
  userId: string,
  statementImportId: string | null,
) {
  if (!statementImportId) return;
  const pending = await db.query.transactions.findMany({
    where: (tx, { eq, and }) =>
      and(
        eq(tx.userId, userId),
        eq(tx.statementImportId, statementImportId),
        eq(tx.reconciliationStatus, "unreconciled"),
      ),
    columns: { id: true },
  });
  await db
    .update(financeSchema.statementImports)
    .set({ pendingCount: pending.length, updatedAt: new Date().toISOString() })
    .where(
      and(
        eq(financeSchema.statementImports.id, statementImportId),
        eq(financeSchema.statementImports.userId, userId),
      ),
    );
}

reconciliation.get("/", async (c) => {
  const userId = currentUserId(c);
  const db = getFinanceDb(c.env.DB);
  const [imports, accounts, transactions, matches] = await Promise.all([
    db.query.statementImports.findMany({
      where: (row, { eq }) => eq(row.userId, userId),
      orderBy: (row, { desc }) => [desc(row.periodEnd), desc(row.createdAt)],
    }),
    db.query.accounts.findMany({
      where: (row, { eq }) => eq(row.userId, userId),
    }),
    db.query.transactions.findMany({
      where: (row, { eq }) => eq(row.userId, userId),
      orderBy: (row, { desc }) => [desc(row.date), desc(row.id)],
    }),
    db.query.transferMatches.findMany({
      where: (row, { eq }) => eq(row.userId, userId),
      orderBy: (row, { desc }) => [desc(row.createdAt)],
    }),
  ]);

  const pending = transactions
    .filter(
      (transaction) =>
        transaction.statementImportId &&
        transaction.reconciliationStatus === "unreconciled",
    )
    .map((transaction) => {
      let bestCandidate: { id: number; confidence: number } | null = null;
      for (const candidate of transactions) {
        if (candidate.id === transaction.id) continue;
        const confidence = transferConfidence({
          rowDate: transaction.date,
          rowSignedAmount:
            directionOf(transaction) === "inflow"
              ? transaction.amount
              : -transaction.amount,
          rowCurrency: transaction.currency,
          rowAccountId: transaction.accountId ?? "",
          candidateDate: candidate.date,
          candidateAmount: candidate.amount,
          candidateCurrency: candidate.currency,
          candidateAccountId: candidate.accountId,
          candidateFlowDirection: directionOf(candidate),
        });
        if (
          confidence != null &&
          (!bestCandidate || confidence > bestCandidate.confidence)
        ) {
          bestCandidate = { id: candidate.id, confidence };
        }
      }
      return {
        ...transaction,
        transferCandidateId: bestCandidate?.id ?? null,
        transferConfidence: bestCandidate?.confidence ?? null,
      };
    });

  return c.json({ imports, accounts, pending, matches });
});

reconciliation.patch(
  "/transactions/:id",
  zValidator("json", financeTransactionReconciliationSchema),
  async (c) => {
    const userId = currentUserId(c);
    const id = Number(c.req.param("id"));
    const { status } = c.req.valid("json");
    const db = getFinanceDb(c.env.DB);
    const existing = await db.query.transactions.findFirst({
      where: (tx, { eq, and }) => and(eq(tx.id, id), eq(tx.userId, userId)),
    });
    if (!existing) return c.json({ error: "Not found" }, 404);
    const [updated] = await db
      .update(financeSchema.transactions)
      .set({
        reconciliationStatus: status,
        updatedAt: new Date().toISOString(),
      })
      .where(
        and(
          eq(financeSchema.transactions.id, id),
          eq(financeSchema.transactions.userId, userId),
        ),
      )
      .returning();
    await refreshPendingCount(db, userId, existing.statementImportId);
    return c.json(updated);
  },
);

async function confirmTransfer(
  db: FinanceDb,
  userId: string,
  sourceTransactionId: number,
  destinationTransactionId: number,
) {
  const [source, destination] = await Promise.all([
    db.query.transactions.findFirst({
      where: (tx, { eq, and }) =>
        and(eq(tx.id, sourceTransactionId), eq(tx.userId, userId)),
    }),
    db.query.transactions.findFirst({
      where: (tx, { eq, and }) =>
        and(eq(tx.id, destinationTransactionId), eq(tx.userId, userId)),
    }),
  ]);
  if (!source || !destination)
    return { error: "Transaction not found", status: 404 } as const;
  if (
    directionOf(source) !== "outflow" ||
    directionOf(destination) !== "inflow" ||
    !source.accountId ||
    !destination.accountId ||
    source.accountId === destination.accountId ||
    source.currency !== destination.currency ||
    Math.abs(source.amount - destination.amount) > 0.01
  ) {
    return {
      error: "Transactions do not form a valid transfer pair",
      status: 400,
    } as const;
  }

  const now = new Date().toISOString();
  const groupId =
    source.transferGroupId ??
    destination.transferGroupId ??
    crypto.randomUUID();
  const existingMatch = await db.query.transferMatches.findFirst({
    where: (match, { eq, and }) =>
      and(
        eq(match.userId, userId),
        eq(match.sourceTransactionId, source.id),
        eq(match.destinationTransactionId, destination.id),
      ),
  });
  const sourceUpdate = db
    .update(financeSchema.transactions)
    .set({
      type: "transfer",
      transferGroupId: groupId,
      reconciliationStatus: "reconciled",
      flowDirection: "outflow",
      updatedAt: now,
    })
    .where(
      and(
        eq(financeSchema.transactions.id, source.id),
        eq(financeSchema.transactions.userId, userId),
      ),
    );
  const destinationUpdate = db
    .update(financeSchema.transactions)
    .set({
      type: "transfer",
      transferGroupId: groupId,
      reconciliationStatus: "reconciled",
      flowDirection: "inflow",
      updatedAt: now,
    })
    .where(
      and(
        eq(financeSchema.transactions.id, destination.id),
        eq(financeSchema.transactions.userId, userId),
      ),
    );
  const matchWrite = existingMatch
    ? db
        .update(financeSchema.transferMatches)
        .set({ status: "confirmed", confidence: 1, updatedAt: now })
        .where(
          and(
            eq(financeSchema.transferMatches.id, existingMatch.id),
            eq(financeSchema.transferMatches.userId, userId),
          ),
        )
    : db.insert(financeSchema.transferMatches).values({
        id: crypto.randomUUID(),
        userId,
        sourceTransactionId: source.id,
        destinationTransactionId: destination.id,
        status: "confirmed",
        confidence: 1,
        createdAt: now,
        updatedAt: now,
      });

  await db.batch([sourceUpdate, destinationUpdate, matchWrite]);
  await Promise.all([
    refreshPendingCount(db, userId, source.statementImportId),
    refreshPendingCount(db, userId, destination.statementImportId),
  ]);
  return {
    groupId,
    sourceTransactionId: source.id,
    destinationTransactionId: destination.id,
  };
}

reconciliation.post(
  "/transfer-matches",
  zValidator("json", financeTransferMatchCreateSchema),
  async (c) => {
    const userId = currentUserId(c);
    const body = c.req.valid("json");
    const result = await confirmTransfer(
      getFinanceDb(c.env.DB),
      userId,
      body.sourceTransactionId,
      body.destinationTransactionId,
    );
    if ("error" in result)
      return c.json({ error: result.error }, result.status);
    return c.json(result, 201);
  },
);

reconciliation.patch(
  "/transfer-matches/:id",
  zValidator("json", financeTransferMatchUpdateSchema),
  async (c) => {
    const userId = currentUserId(c);
    const id = c.req.param("id");
    const { status } = c.req.valid("json");
    const db = getFinanceDb(c.env.DB);
    const match = await db.query.transferMatches.findFirst({
      where: (row, { eq, and }) => and(eq(row.id, id), eq(row.userId, userId)),
    });
    if (!match) return c.json({ error: "Not found" }, 404);
    if (status === "confirmed") {
      const result = await confirmTransfer(
        db,
        userId,
        match.sourceTransactionId,
        match.destinationTransactionId,
      );
      if ("error" in result)
        return c.json({ error: result.error }, result.status);
      return c.json(result);
    }
    const [updated] = await db
      .update(financeSchema.transferMatches)
      .set({ status: "rejected", updatedAt: new Date().toISOString() })
      .where(
        and(
          eq(financeSchema.transferMatches.id, id),
          eq(financeSchema.transferMatches.userId, userId),
        ),
      )
      .returning();
    return c.json(updated);
  },
);

export default reconciliation;
