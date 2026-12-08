import { zValidator } from "@hono/zod-validator";
import {
  financeTransactionCreateSchema,
  financeTransactionUpdateSchema,
} from "@timeflow/shared";
import { Hono } from "hono";
import { eq, and, sql } from "drizzle-orm";
import { financeSchema, getFinanceDb } from "../../db/finance-db";
import {
  assertTransactionUnchanged,
  isFinanceWriteConflict,
  debtPaymentAmounts,
  debtTransactionUpdates,
} from "../../lib/finance/debt-transaction";
import {
  getEquivalentAmounts,
  requiresFxRate,
} from "../../lib/finance/currency";
import { getUserSecondaryCurrency } from "../../lib/finance/fx-rates";
import { parseTitheExemption } from "../../lib/finance/tithe-exemption";
import {
  maybeCreateTitheCommitment,
  syncTitheCommitmentForIncome,
} from "../../lib/finance/tithe-transaction";
import { requireAuth, type AuthVars } from "../../middleware/auth";
import { currentUserId } from "../../middleware/user-scope";

const TITHE_COMMITMENT_BLOCK_MESSAGE =
  "This transaction has a tithe commitment with recorded payments. Delete it from the Tithe section.";

const transactions = new Hono<{ Bindings: Env; Variables: AuthVars }>();
transactions.use("*", requireAuth);
transactions.onError((error, c) => {
  if (isFinanceWriteConflict(error))
    return c.json(
      { error: "The transaction or debt changed. Reload and try again." },
      409,
    );
  console.error(error);
  return c.json({ error: "Could not save the transaction" }, 500);
});

transactions.get("/", async (c) => {
  const userId = currentUserId(c);
  const db = getFinanceDb(c.env.DB);
  const results = await db.query.transactions.findMany({
    where: (t, { eq }) => eq(t.userId, userId),
    orderBy: (t, { desc }) => [desc(t.date), desc(t.createdAt)],
  });
  return c.json(results);
});

transactions.post(
  "/",
  zValidator("json", financeTransactionCreateSchema),
  async (c) => {
    const userId = currentUserId(c);
    const body = c.req.valid("json");

    if (requiresFxRate(body.currency) && (!body.trm || body.trm <= 1)) {
      return c.json(
        {
          error: `Invalid FX rate for ${body.currency}. Must be greater than 1.`,
        },
        400,
      );
    }

    const titheExemption = parseTitheExemption(body.titheExemption);
    const db = getFinanceDb(c.env.DB);
    const secondaryCurrency = await getUserSecondaryCurrency(db, userId);
    if (body.accountId) {
      const account = await db.query.accounts.findFirst({
        where: (row, { eq, and }) =>
          and(eq(row.id, body.accountId!), eq(row.userId, userId)),
      });
      if (!account || account.archivedAt) {
        return c.json({ error: "Account not found" }, 404);
      }
    }

    let paymentAmounts;
    let debtUpdates;
    try {
      paymentAmounts = debtPaymentAmounts(body);
      debtUpdates = await debtTransactionUpdates(db, userId, undefined, {
        ...body,
        ...paymentAmounts,
      });
    } catch (error) {
      return c.json(
        {
          error:
            error instanceof Error ? error.message : "Invalid debt payment",
        },
        400,
      );
    }
    const insert = db
      .insert(financeSchema.transactions)
      .values({
        date: body.date,
        type: body.type,
        concept: body.concept,
        categoryId: body.categoryId,
        amount: body.amount,
        currency: body.currency,
        trm: body.trm ?? 1,
        amountInBase: body.amountInBase,
        amountInSecondary: body.amountInSecondary,
        secondaryCurrency: body.secondaryCurrency ?? secondaryCurrency,
        notes: body.notes ?? null,
        attachments: body.attachments ?? null,
        invoiceId: body.invoiceId ?? null,
        debtId: paymentAmounts.debtId,
        isRecurring: body.isRecurring ?? false,
        capitalAmount: paymentAmounts.capitalAmount,
        interestAmount: paymentAmounts.interestAmount,
        accountId: body.accountId ?? null,
        accountAmount: body.accountAmount ?? null,
        flowDirection:
          body.type === "transfer"
            ? (body.flowDirection ?? "outflow")
            : body.type === "income"
              ? "inflow"
              : "outflow",
        titheExemption: titheExemption ?? null,
        isTitheCalculated: false,
        userId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .returning();

    const [result] = await db.batch([insert, ...debtUpdates]);
    const tx = result[0];

    if (body.type === "income" && tx?.id && body.amountInBase > 0) {
      await maybeCreateTitheCommitment(
        db,
        userId,
        {
          id: tx.id,
          date: body.date,
          amount: body.amount,
          currency: body.currency,
          trm: body.trm ?? 1,
          amountInBase: body.amountInBase,
          categoryId: body.categoryId,
        },
        titheExemption,
      );
    }

    return c.json(tx);
  },
);

transactions.put(
  "/:id",
  zValidator("json", financeTransactionUpdateSchema),
  async (c) => {
    const userId = currentUserId(c);
    const id = parseInt(c.req.param("id"), 10);
    const body = c.req.valid("json");
    const db = getFinanceDb(c.env.DB);

    const existing = await db.query.transactions.findFirst({
      where: (t, { eq, and }) => and(eq(t.id, id), eq(t.userId, userId)),
    });
    if (!existing) return c.json({ error: "Not found" }, 404);
    const paymentFields = [
      "amount",
      "currency",
      "trm",
      "amountInBase",
      "amountInSecondary",
      "secondaryCurrency",
      "type",
      "categoryId",
    ] as const;
    if (
      paymentFields.some(
        (key) => body[key] !== undefined && body[key] !== existing[key],
      )
    ) {
      const tithePayment = await db.query.tithePayments.findFirst({
        where: (p, { eq, and }) =>
          and(eq(p.transactionId, id), eq(p.userId, userId)),
      });
      if (tithePayment)
        return c.json(
          {
            error: {
              code: "tithe_payment_linked",
              message:
                "Desvincula primero el pago en Diezmo y ofrendas para modificar su monto, moneda o categoría.",
            },
          },
          409,
        );
    }

    const accountIdChanged =
      body.accountId !== undefined && body.accountId !== existing.accountId;
    // Historical transactions may remain linked after an account is archived.
    // Validate only a newly assigned account; keeping the existing link is safe.
    if (body.accountId && accountIdChanged) {
      const account = await db.query.accounts.findFirst({
        where: (row, { eq, and }) =>
          and(eq(row.id, body.accountId!), eq(row.userId, userId)),
      });
      if (!account || account.archivedAt) {
        return c.json({ error: "Account not found" }, 404);
      }
    }

    if (
      requiresFxRate(body.currency ?? existing.currency) &&
      (body.trm ?? existing.trm) <= 1
    ) {
      return c.json(
        {
          error: `Invalid FX rate for ${body.currency}. Must be greater than 1.`,
        },
        400,
      );
    }

    const nextType = body.type ?? existing.type;
    let paymentAmounts;
    let debtUpdates;
    try {
      const payment = {
        ...existing,
        ...body,
        type: nextType,
        capitalAmount:
          body.capitalAmount !== undefined
            ? body.capitalAmount
            : (body.amount !== undefined && body.amount !== existing.amount) ||
                body.interestAmount !== undefined
              ? null
              : existing.capitalAmount,
      };
      paymentAmounts = debtPaymentAmounts(payment);
      debtUpdates = await debtTransactionUpdates(db, userId, existing, {
        ...payment,
        ...paymentAmounts,
      });
    } catch (error) {
      return c.json(
        {
          error:
            error instanceof Error ? error.message : "Invalid debt payment",
        },
        400,
      );
    }
    let removeCommitmentId: number | undefined;
    if (body.type !== undefined && body.type !== "income") {
      const commitment = await db.query.titheCommitments.findFirst({
        where: (tc, { eq, and }) =>
          and(eq(tc.incomeTransactionId, id), eq(tc.userId, userId)),
      });

      if (commitment) {
        const linkedPayments = await db
          .select()
          .from(financeSchema.commitmentPayments)
          .where(
            eq(financeSchema.commitmentPayments.commitmentId, commitment.id),
          );

        if (linkedPayments.length > 0) {
          return c.json({ error: TITHE_COMMITMENT_BLOCK_MESSAGE }, 400);
        }

        removeCommitmentId = commitment.id;
      }
    }

    const updates: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };
    const allowedFields = [
      "date",
      "type",
      "concept",
      "categoryId",
      "amount",
      "currency",
      "trm",
      "amountInBase",
      "amountInSecondary",
      "secondaryCurrency",
      "notes",
      "attachments",
      "invoiceId",
      "debtId",
      "isRecurring",
      "capitalAmount",
      "interestAmount",
      "accountId",
      "accountAmount",
      "flowDirection",
      "titheExemption",
    ] as const;
    for (const key of allowedFields) {
      if (body[key] !== undefined) updates[key] = body[key];
    }
    if (
      body.accountId === null ||
      (accountIdChanged && body.accountAmount === undefined)
    ) {
      updates.accountAmount = null;
    }
    if (body.titheExemption !== undefined) {
      updates.titheExemption = parseTitheExemption(body.titheExemption);
    }

    Object.assign(updates, paymentAmounts, {
      flowDirection:
        nextType === "transfer"
          ? (body.flowDirection ??
            existing.flowDirection ??
            (existing.type === "income" ? "inflow" : "outflow"))
          : nextType === "income"
            ? "inflow"
            : "outflow",
    });
    if (
      (body.amount !== undefined && body.amount !== existing.amount) ||
      (body.currency !== undefined && body.currency !== existing.currency) ||
      (body.trm !== undefined && body.trm !== existing.trm)
    ) {
      const amount = body.amount ?? existing.amount;
      const currency = body.currency ?? existing.currency;
      const trm = body.trm ?? existing.trm;
      const secondaryCurrency =
        body.secondaryCurrency ??
        existing.secondaryCurrency ??
        (await getUserSecondaryCurrency(db, userId));
      // EUR's historical USD conversion remains a snapshot unless supplied by the client.
      const eurToUsd =
        existing.currency === "EUR" && existing.amount > 0
          ? existing.amountInBase / existing.amount
          : 1;
      if (
        currency === "EUR" &&
        existing.currency !== "EUR" &&
        body.amountInBase === undefined
      ) {
        return c.json(
          {
            error: "A EUR conversion amount is required when changing currency",
          },
          400,
        );
      }
      const equivalents = getEquivalentAmounts(
        amount,
        currency,
        secondaryCurrency,
        { trm, eurToUsd },
      );
      updates.amountInBase = body.amountInBase ?? equivalents.amountInBase;
      updates.amountInSecondary =
        body.amountInSecondary ?? equivalents.amountInSecondary;
      updates.secondaryCurrency = secondaryCurrency;
      const accountId =
        body.accountId !== undefined ? body.accountId : existing.accountId;
      if (accountId && body.accountAmount === undefined && !accountIdChanged) {
        const account = await db.query.accounts.findFirst({
          where: (a, { and, eq }) =>
            and(eq(a.id, accountId), eq(a.userId, userId)),
        });
        if (account)
          updates.accountAmount =
            account.currency === currency
              ? amount
              : account.currency === "USD"
                ? updates.amountInBase
                : account.currency === secondaryCurrency
                  ? updates.amountInSecondary
                  : null;
      }
    }
    const update = db
      .update(financeSchema.transactions)
      .set(updates)
      .where(
        and(
          eq(financeSchema.transactions.id, id),
          eq(financeSchema.transactions.userId, userId),
        ),
      )
      .returning();

    const commitmentUpdates = removeCommitmentId
      ? [
          db
            .delete(financeSchema.titheCommitments)
            .where(
              and(
                eq(financeSchema.titheCommitments.id, removeCommitmentId),
                eq(financeSchema.titheCommitments.userId, userId),
              ),
            ),
        ]
      : [];
    const [, result] = await db.batch([
      assertTransactionUnchanged(db, userId, existing),
      update,
      ...(paymentFields.some(
        (key) => updates[key] !== undefined && updates[key] !== existing[key],
      )
        ? [
            db
              .select({
                valid: sql<number>`CASE WHEN
          NOT EXISTS (SELECT 1 FROM ${financeSchema.tithePayments} WHERE ${financeSchema.tithePayments.userId}=${userId} AND ${financeSchema.tithePayments.transactionId}=${id})
          AND NOT EXISTS (SELECT 1 FROM ${financeSchema.titheCommitments} cm JOIN ${financeSchema.commitmentPayments} cp ON cp.commitment_id=cm.id JOIN ${financeSchema.tithePayments} p ON p.id=cp.payment_id AND p.user_id=${userId} WHERE cm.user_id=${userId} AND cm.income_transaction_id=${id})
          THEN 1 ELSE json_extract('[0]', '$[FINANCE_WRITE_CONFLICT') END`,
              })
              .from(sql`(select 1)`),
          ]
        : []),
      ...debtUpdates,
      ...commitmentUpdates,
    ]);
    const updated = result[0];

    if (updated && updated.type === "income") {
      const exemption = parseTitheExemption(updated.titheExemption);
      const fieldsChanged =
        body.type != null ||
        body.trm != null ||
        body.currency != null ||
        body.categoryId != null ||
        body.amount != null ||
        body.amountInBase != null ||
        body.titheExemption !== undefined;

      if (fieldsChanged) {
        await syncTitheCommitmentForIncome(
          db,
          userId,
          {
            id: updated.id,
            type: updated.type,
            date: updated.date,
            amount: updated.amount,
            currency: updated.currency,
            trm: updated.trm,
            amountInBase: updated.amountInBase,
            categoryId: updated.categoryId,
          },
          exemption,
        );
      }
    }

    return c.json(updated);
  },
);

transactions.delete("/:id", async (c) => {
  const userId = currentUserId(c);
  const id = parseInt(c.req.param("id"), 10);
  const db = getFinanceDb(c.env.DB);
  const {
    transactions: txTable,
    invoices,
    invoiceItems,
    titheCommitments,
  } = financeSchema;

  const tx = await db.query.transactions.findFirst({
    where: (t, { eq, and }) => and(eq(t.id, id), eq(t.userId, userId)),
  });
  if (!tx) return c.json({ error: "Not found" }, 404);

  const commitment = await db.query.titheCommitments.findFirst({
    where: (tc, { eq, and }) =>
      and(eq(tc.incomeTransactionId, id), eq(tc.userId, userId)),
  });

  if (commitment) {
    const linkedPayments = await db
      .select()
      .from(financeSchema.commitmentPayments)
      .where(eq(financeSchema.commitmentPayments.commitmentId, commitment.id));

    if (linkedPayments.length > 0) {
      return c.json({ error: TITHE_COMMITMENT_BLOCK_MESSAGE }, 400);
    }
  }

  const payment = await db.query.tithePayments.findFirst({
    where: (tp, { eq, and }) =>
      and(eq(tp.transactionId, id), eq(tp.userId, userId)),
  });

  if (payment) {
    return c.json(
      {
        error:
          "This transaction is a recorded tithe/offering payment. Delete it from the Tithe section.",
      },
      400,
    );
  }

  const linkedInvoice = tx.invoiceId
    ? await db.query.invoices.findFirst({
        where: (invoice, { and, eq }) =>
          and(eq(invoice.id, tx.invoiceId!), eq(invoice.userId, userId)),
      })
    : undefined;
  const invoiceId = linkedInvoice?.id;
  const debtUpdates = await debtTransactionUpdates(db, userId, tx);
  await db.batch([
    assertTransactionUnchanged(db, userId, tx),
    db
      .delete(txTable)
      .where(and(eq(txTable.id, id), eq(txTable.userId, userId))),
    ...debtUpdates,
    ...(commitment
      ? [
          db
            .delete(titheCommitments)
            .where(
              and(
                eq(titheCommitments.id, commitment.id),
                eq(titheCommitments.userId, userId),
              ),
            ),
        ]
      : []),
    ...(invoiceId
      ? [
          db.delete(invoiceItems).where(eq(invoiceItems.invoiceId, invoiceId)),
          db
            .delete(invoices)
            .where(
              and(eq(invoices.id, invoiceId), eq(invoices.userId, userId)),
            ),
        ]
      : []),
    db
      .update(financeSchema.sharedCommitmentMembers)
      .set({ contributedAt: null, expenseTransactionId: null })
      .where(
        and(
          eq(financeSchema.sharedCommitmentMembers.expenseTransactionId, id),
          eq(financeSchema.sharedCommitmentMembers.userId, userId),
        ),
      ),
  ]);

  return c.json({
    deleted: {
      transaction: 1,
      invoice: invoiceId ? 1 : 0,
      items: invoiceId ? "cascade" : 0,
    },
  });
});

export default transactions;
