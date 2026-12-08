import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { eq, and, sql, inArray, or } from "drizzle-orm";
import {
  distributeTitheSchema,
  settleTitheSchema,
  registerTithePaymentSchema,
  titheCents,
  convertTitheCents,
  titheAllocationUsdCents,
  type TitheFunding,
  type TithePayment,
  type TithePaymentDetail,
} from "@timeflow/shared";
import { financeSchema, getFinanceDb } from "../../db/finance-db";
import { getEquivalentAmounts } from "../../lib/finance/currency";
import { getUserSecondaryCurrency } from "../../lib/finance/fx-rates";
import { requireAuth, type AuthVars } from "../../middleware/auth";
import { isFinanceWriteConflict } from "../../lib/finance/debt-transaction";
import { currentUserId } from "../../middleware/user-scope";

const tithePayments = new Hono<{ Bindings: Env; Variables: AuthVars }>();
tithePayments.use("*", requireAuth);
tithePayments.onError((error, c) => {
  if (isFinanceWriteConflict(error))
    return c.json(
      {
        error: {
          code: "allocation_conflict",
          message:
            "El saldo del pago o de un compromiso cambió. Actualiza y revisa los montos.",
        },
      },
      409,
    );
  throw error;
});

async function fundingSources(
  d1: D1Database,
  userId: string,
  includeLegacyPartial = false,
): Promise<TitheFunding[]> {
  const db = getFinanceDb(d1);
  const txs = await db
    .select({ tx: financeSchema.transactions })
    .from(financeSchema.transactions)
    .innerJoin(
      financeSchema.categories,
      and(
        eq(financeSchema.categories.id, financeSchema.transactions.categoryId),
        eq(financeSchema.categories.userId, userId),
      ),
    )
    .where(
      and(
        eq(financeSchema.transactions.userId, userId),
        sql`${financeSchema.transactions.type} IN ('expense', 'debt_payment')`,
        sql`${financeSchema.categories.name} IN ('Diezmo', 'Diezmo y Ofrenda', 'Ofrendas', 'Ofrenda')`,
      ),
    );
  const links = await db
    .select({
      transactionId: financeSchema.tithePayments.transactionId,
      usd: financeSchema.commitmentPayments.amountUsd,
      original: financeSchema.commitmentPayments.amountOriginalCents,
    })
    .from(financeSchema.commitmentPayments)
    .innerJoin(
      financeSchema.tithePayments,
      eq(
        financeSchema.tithePayments.id,
        financeSchema.commitmentPayments.paymentId,
      ),
    )
    .where(eq(financeSchema.tithePayments.userId, userId));
  return txs
    .filter(({ tx }) => tx.amount > 0 && tx.amountInBase > 0)
    .map(({ tx }) => {
      const amountCents = titheCents(tx.amount);
      const amountUsdCents = titheCents(tx.amountInBase);
      const allocations = links.filter((l) => l.transactionId === tx.id);
      const allocatedCents = allocations.some((l) => l.original === null)
        ? amountCents
        : allocations.reduce(
            (sum, l) =>
              sum +
              (l.original ??
                convertTitheCents(
                  titheCents(l.usd),
                  amountCents,
                  amountUsdCents,
                )),
            0,
          );
      return {
        transactionId: tx.id,
        date: tx.date,
        concept: tx.concept,
        currency: tx.currency,
        amountCents,
        amountUsdCents:
          allocatedCents === amountCents && allocations.length
            ? allocations.reduce((sum, l) => sum + titheCents(l.usd), 0)
            : amountUsdCents,
        allocatedCents,
        availableCents:
          allocations.length && !includeLegacyPartial
            ? 0
            : Math.max(0, amountCents - allocatedCents),
        allocatedUsdCents: allocations.reduce(
          (sum, l) => sum + titheCents(l.usd),
          0,
        ),
      };
    });
}

tithePayments.get("/available", async (c) =>
  c.json(await fundingSources(c.env.DB, currentUserId(c))),
);

async function listPayments(
  d1: D1Database,
  userId: string,
  paymentId?: number,
): Promise<TithePayment[]> {
  const db = getFinanceDb(d1);
  const payments = await db
    .select({
      payment: financeSchema.tithePayments,
      transactionConcept: financeSchema.transactions.concept,
    })
    .from(financeSchema.tithePayments)
    .leftJoin(
      financeSchema.transactions,
      and(
        eq(
          financeSchema.transactions.id,
          financeSchema.tithePayments.transactionId,
        ),
        eq(financeSchema.transactions.userId, userId),
      ),
    )
    .where(
      and(
        eq(financeSchema.tithePayments.userId, userId),
        paymentId === undefined
          ? undefined
          : eq(financeSchema.tithePayments.id, paymentId),
      ),
    )
    .orderBy(sql`${financeSchema.tithePayments.date} DESC`);
  const links = await db
    .select({
      paymentId: financeSchema.commitmentPayments.paymentId,
      commitmentId: financeSchema.titheCommitments.id,
      date: financeSchema.titheCommitments.date,
      concept: financeSchema.transactions.concept,
      usd: financeSchema.commitmentPayments.amountUsd,
      amountCents: financeSchema.commitmentPayments.amountOriginalCents,
    })
    .from(financeSchema.commitmentPayments)
    .innerJoin(
      financeSchema.tithePayments,
      eq(
        financeSchema.tithePayments.id,
        financeSchema.commitmentPayments.paymentId,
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
    )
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
    .where(
      and(
        eq(financeSchema.tithePayments.userId, userId),
        paymentId === undefined
          ? undefined
          : eq(financeSchema.tithePayments.id, paymentId),
      ),
    );
  const result: TithePayment[] = payments.map((p) => ({
    ...p.payment,
    transactionConcept: p.transactionConcept,
    allocations: links
      .filter((l) => l.paymentId === p.payment.id)
      .map((l) => ({
        commitmentId: l.commitmentId,
        date: l.date,
        concept: l.concept ?? "",
        amountUsdCents: titheCents(l.usd),
        amountCents: l.amountCents,
      })),
  }));
  return result;
}

tithePayments.get("/", async (c) =>
  c.json(await listPayments(c.env.DB, currentUserId(c))),
);

tithePayments.get("/:id", async (c) => {
  const userId = currentUserId(c);
  const id = Number(c.req.param("id"));
  if (!Number.isSafeInteger(id) || id <= 0)
    return c.json(
      { error: { code: "not_found", message: "No se encontró el pago." } },
      404,
    );
  const [payment] = await listPayments(c.env.DB, userId, id);
  if (!payment)
    return c.json(
      { error: { code: "not_found", message: "No se encontró el pago." } },
      404,
    );
  const db = getFinanceDb(c.env.DB);
  const [source] =
    payment.transactionId === null
      ? []
      : await db
          .select({
            tx: financeSchema.transactions,
            accountName: financeSchema.accounts.name,
            categoryName: financeSchema.categories.name,
          })
          .from(financeSchema.transactions)
          .leftJoin(
            financeSchema.accounts,
            and(
              eq(
                financeSchema.accounts.id,
                financeSchema.transactions.accountId,
              ),
              eq(financeSchema.accounts.userId, userId),
            ),
          )
          .leftJoin(
            financeSchema.categories,
            and(
              eq(
                financeSchema.categories.id,
                financeSchema.transactions.categoryId,
              ),
              eq(financeSchema.categories.userId, userId),
            ),
          )
          .where(
            and(
              eq(financeSchema.transactions.userId, userId),
              eq(financeSchema.transactions.id, payment.transactionId),
            ),
          );
  const commitmentIds = [
    ...new Set(payment.allocations.map((a) => a.commitmentId)),
  ];
  const rows = commitmentIds.length
    ? await db
        .select({
          cm: financeSchema.titheCommitments,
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
        .where(
          and(
            eq(financeSchema.titheCommitments.userId, userId),
            inArray(financeSchema.titheCommitments.id, commitmentIds),
          ),
        )
    : [];
  const allLinks = commitmentIds.length
    ? await db
        .select({
          commitmentId: financeSchema.commitmentPayments.commitmentId,
          usd: financeSchema.commitmentPayments.amountUsd,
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
        )
        .where(inArray(financeSchema.titheCommitments.id, commitmentIds))
    : [];
  const transactions = [
    ...(source ? [source.tx] : []),
    ...rows.flatMap((r) => (r.income ? [r.income] : [])),
  ];
  const txIds = transactions.map((tx) => tx.id);
  const invoiceIds = transactions.flatMap((tx) =>
    tx.invoiceId === null ? [] : [tx.invoiceId],
  );
  const invoices = txIds.length
    ? await db.query.invoices.findMany({
        where: and(
          eq(financeSchema.invoices.userId, userId),
          or(
            inArray(financeSchema.invoices.transactionId, txIds),
            inArray(financeSchema.invoices.id, invoiceIds),
          ),
        ),
      })
    : [];
  function receipts(tx: typeof financeSchema.transactions.$inferSelect | null) {
    if (!tx) return [];
    return [
      ...new Set([
        ...(tx.attachments ?? []),
        ...invoices
          .filter(
            (invoice) =>
              invoice.id === tx.invoiceId || invoice.transactionId === tx.id,
          )
          .flatMap((invoice) =>
            invoice.attachmentUrl ? [invoice.attachmentUrl] : [],
          ),
      ]),
    ];
  }
  const detail: TithePaymentDetail = {
    payment,
    transaction: source
      ? {
          id: source.tx.id,
          date: source.tx.date,
          concept: source.tx.concept,
          amountCents: titheCents(source.tx.amount),
          currency: source.tx.currency,
          amountUsdCents: titheCents(source.tx.amountInBase),
          trm: source.tx.trm,
          accountName: source.accountName,
          categoryName: source.categoryName,
          notes: source.tx.notes,
        }
      : null,
    funding:
      (await fundingSources(c.env.DB, userId)).find(
        (s) => s.transactionId === source?.tx.id,
      ) ?? null,
    attachments: [
      ...new Set([
        ...(payment.attachmentUrl ? [payment.attachmentUrl] : []),
        ...receipts(source?.tx ?? null),
      ]),
    ],
    commitments: rows.map(({ cm, income }) => {
      const links = payment.allocations.filter((a) => a.commitmentId === cm.id);
      const paidUsdCents = allLinks
        .filter((a) => a.commitmentId === cm.id)
        .reduce((sum, a) => sum + titheCents(a.usd), 0);
      const totalUsdCents = titheCents(cm.totalAmount);
      const status =
        cm.status === "paid" || paidUsdCents >= totalUsdCents
          ? "paid"
          : paidUsdCents > 0
            ? "partial"
            : "pending";
      return {
        id: cm.id,
        date: cm.date,
        concept: income?.concept ?? "",
        incomeTransactionId: income?.id ?? null,
        incomeAmountCents: titheCents(income?.amount ?? cm.incomeAmount),
        incomeCurrency: income?.currency ?? cm.incomeCurrency,
        tithePercent: cm.tithePercent,
        offeringPercent: cm.offeringPercent,
        totalUsdCents,
        paidUsdCents,
        remainingUsdCents:
          status === "paid" ? 0 : Math.max(0, totalUsdCents - paidUsdCents),
        allocatedUsdCents: links.reduce((sum, a) => sum + a.amountUsdCents, 0),
        allocatedOriginalCents: links.some((a) => a.amountCents === null)
          ? null
          : links.reduce((sum, a) => sum + (a.amountCents ?? 0), 0),
        status,
        attachments: receipts(income),
      };
    }),
  };
  return c.json(detail);
});

// A recorded payment is one expense. Distribution is an explicit, separate action.
tithePayments.post(
  "/",
  zValidator("json", registerTithePaymentSchema),
  async (c) => {
    const userId = currentUserId(c);
    const body = c.req.valid("json");
    const db = getFinanceDb(c.env.DB);
    const category = await db.query.categories.findFirst({
      where: (cat, { eq, and, inArray }) =>
        and(
          eq(cat.userId, userId),
          inArray(cat.name, [
            "Diezmo",
            "Diezmo y Ofrenda",
            "Ofrendas",
            "Ofrenda",
          ]),
        ),
    });
    if (!category)
      return c.json(
        {
          error: {
            code: "category_missing",
            message: "No existe una categoría de diezmos.",
          },
        },
        400,
      );
    const secondaryCurrency = await getUserSecondaryCurrency(db, userId);
    const amounts = getEquivalentAmounts(
      body.amountCents / 100,
      body.currency,
      secondaryCurrency,
      { trm: body.trm, eurToUsd: 1.05 },
    );
    if (titheCents(amounts.amountInBase) <= 0)
      return c.json(
        {
          error: {
            code: "invalid_amount",
            message: "El monto debe equivaler al menos a USD 0,01.",
          },
        },
        400,
      );
    const now = new Date().toISOString();
    const [transactions] = await db.batch([
      db
        .insert(financeSchema.transactions)
        .values({
          userId,
          date: body.date,
          type: "expense",
          concept: body.destination,
          categoryId: category.id,
          amount: body.amountCents / 100,
          currency: body.currency,
          trm: body.trm,
          ...amounts,
          secondaryCurrency,
          isTitheCalculated: true,
          flowDirection: "outflow",
          createdAt: now,
          updatedAt: now,
        })
        .returning(),
      db.insert(financeSchema.tithePayments).values({
        userId,
        date: body.date,
        amountUsd: amounts.amountInBase,
        amountCop:
          secondaryCurrency === "COP" ? amounts.amountInSecondary : null,
        currency: body.currency,
        paidTo: body.destination,
        type: "both",
        notes: body.notes ?? null,
        transactionId: sql`last_insert_rowid()`,
        createdAt: now,
      }),
    ]);
    return c.json({ transactionId: transactions[0]!.id }, 201);
  },
);

// A settlement uses the selected obligations as its USD reference. The original
// expense retains its reporting conversion; no FX difference becomes new funds.
tithePayments.post(
  "/settle",
  zValidator("json", settleTitheSchema),
  async (c) => {
    const userId = currentUserId(c);
    const body = c.req.valid("json");
    const source = (await fundingSources(c.env.DB, userId)).find(
      (s) => s.transactionId === body.transactionId,
    );
    if (!source)
      return c.json(
        { error: { code: "not_found", message: "No se encontró el pago." } },
        404,
      );
    const usdTotal = body.commitments.reduce(
      (sum, cm) => sum + cm.expectedRemainingUsdCents,
      0,
    );
    if (source.currency === "USD" && source.amountCents !== usdTotal)
      return c.json(
        {
          error: {
            code: "invalid_amount",
            message:
              "El pago en USD debe coincidir con el total de los compromisos seleccionados.",
          },
        },
        400,
      );
    const originals = titheAllocationUsdCents(
      body.commitments.map((cm) => cm.expectedRemainingUsdCents),
      usdTotal,
      body.expectedAmountCents,
    );
    if (originals.some((n) => n <= 0))
      return c.json(
        {
          error: {
            code: "invalid_amount",
            message:
              "El pago es demasiado pequeño para los compromisos seleccionados.",
          },
        },
        400,
      );
    const input = JSON.stringify(
      body.commitments.map((cm, i) => ({
        cid: cm.commitmentId,
        usd: cm.expectedRemainingUsdCents,
        original: originals[i],
      })),
    );
    const now = new Date().toISOString();
    // D1 batches are transactional: materialize all expected balances before any
    // write and abort the whole batch on concurrent edits or a repeated submission.
    await c.env.DB.batch([
      c.env.DB.prepare(
        `WITH requested AS (SELECT json_extract(value,'$.cid') cid, json_extract(value,'$.usd') usd FROM json_each(?1)),
    valid AS (SELECT t.id FROM finance_transactions t JOIN finance_categories cat ON cat.id=t.category_id AND cat.user_id=?2
      WHERE t.id=?3 AND t.user_id=?2 AND ROUND(t.amount*100)=?4 AND t.currency=?5
      AND t.type IN ('expense','debt_payment') AND cat.name IN ('Diezmo','Diezmo y Ofrenda','Ofrendas','Ofrenda')
      AND NOT EXISTS(SELECT 1 FROM finance_commitment_payments cp JOIN finance_tithe_payments p ON p.id=cp.payment_id WHERE p.user_id=?2 AND p.transaction_id=t.id)
      AND NOT EXISTS(SELECT 1 FROM requested r LEFT JOIN finance_tithe_commitments cm ON cm.id=r.cid AND cm.user_id=?2
        WHERE cm.id IS NULL OR cm.status='paid' OR r.usd != ROUND(cm.total_amount*100)-COALESCE((SELECT SUM(ROUND(cp.amount_usd*100)) FROM finance_commitment_payments cp JOIN finance_tithe_payments p ON p.id=cp.payment_id AND p.user_id=?2 WHERE cp.commitment_id=cm.id),0)))
    SELECT CASE WHEN EXISTS(SELECT 1 FROM valid) THEN 1 ELSE json_extract('[0]', '$[FINANCE_WRITE_CONFLICT') END AS valid`,
      ).bind(
        input,
        userId,
        source.transactionId,
        body.expectedAmountCents,
        body.expectedCurrency,
      ),
      c.env.DB.prepare(
        `INSERT INTO finance_tithe_payments (user_id,date,amount_usd,amount_cop,currency,paid_to,type,transaction_id,created_at)
      SELECT user_id,date,?3/100.0,CASE WHEN currency='COP' THEN amount WHEN secondary_currency='COP' THEN amount_in_secondary ELSE NULL END,currency,concept,'both',id,?4
      FROM finance_transactions WHERE user_id=?1 AND id=?2 AND NOT EXISTS(SELECT 1 FROM finance_tithe_payments WHERE user_id=?1 AND transaction_id=?2)`,
      ).bind(userId, source.transactionId, usdTotal, now),
      c.env.DB.prepare(
        `UPDATE finance_tithe_payments SET amount_usd=?3/100.0 WHERE user_id=?1 AND transaction_id=?2`,
      ).bind(userId, source.transactionId, usdTotal),
      c.env.DB.prepare(
        `INSERT INTO finance_commitment_payments (commitment_id,payment_id,amount_usd,amount_original_cents,created_at)
      SELECT json_extract(value,'$.cid'),(SELECT MIN(id) FROM finance_tithe_payments WHERE user_id=?1 AND transaction_id=?2),json_extract(value,'$.usd')/100.0,json_extract(value,'$.original'),?4 FROM json_each(?3)`,
      ).bind(userId, source.transactionId, input, now),
      c.env.DB.prepare(
        `UPDATE finance_tithe_commitments SET status='paid' WHERE user_id=?1 AND id IN (SELECT json_extract(value,'$.cid') FROM json_each(?2))`,
      ).bind(userId, input),
    ]);
    return c.json({ settledCount: body.commitments.length });
  },
);

tithePayments.post(
  "/distribute",
  zValidator("json", distributeTitheSchema),
  async (c) => {
    const userId = currentUserId(c);
    const body = c.req.valid("json");
    const source = (await fundingSources(c.env.DB, userId, true)).find(
      (s) => s.transactionId === body.transactionId,
    );
    if (!source)
      return c.json(
        { error: { code: "not_found", message: "No se encontró el pago." } },
        404,
      );
    const amounts = body.allocations.map((a) => a.amountCents);
    const total = amounts.reduce((sum, amount) => sum + amount, 0);
    if (
      body.expectedAllocatedCents !== source.allocatedCents ||
      total > source.availableCents
    )
      return c.json(
        {
          error: {
            code: "allocation_conflict",
            message:
              "El saldo disponible cambió o el reparto supera el pago. Actualiza e inténtalo de nuevo.",
          },
        },
        409,
      );
    const usdAmounts = titheAllocationUsdCents(
      amounts,
      source.amountCents,
      source.amountUsdCents,
      source.allocatedCents,
      source.allocatedUsdCents,
    );
    if (usdAmounts.some((amount) => amount <= 0))
      return c.json(
        {
          error: {
            code: "invalid_amount",
            message: "Cada abono debe equivaler al menos a USD 0,01.",
          },
        },
        400,
      );
    const input = JSON.stringify(
      body.allocations.map((a, i) => ({ ...a, usd: usdAmounts[i] })),
    );
    const now = new Date().toISOString();
    // Materialize the balance guard before inserting any link. The same guarded CTE
    // protects registration and allocation within one D1 transaction, including retries.
    const guard = `WITH requested AS MATERIALIZED (
    SELECT json_extract(value, '$.commitmentId') AS cid, json_extract(value, '$.amountCents') AS original, json_extract(value, '$.usd') AS usd FROM json_each(?1)
  ), valid AS MATERIALIZED (
    SELECT t.* FROM finance_transactions t JOIN finance_categories cat ON cat.id=t.category_id AND cat.user_id=?2
    WHERE t.user_id=?2 AND t.id=?3 AND t.type IN ('expense','debt_payment')
    AND cat.name IN ('Diezmo','Diezmo y Ofrenda','Ofrendas','Ofrenda')
    AND ROUND(t.amount*100)=?4 AND ROUND(t.amount_in_base*100)=?5
    AND COALESCE((SELECT SUM(COALESCE(cp.amount_original_cents, ROUND(ROUND(cp.amount_usd*100)*?4*1.0/?5))) FROM finance_commitment_payments cp JOIN finance_tithe_payments p ON p.id=cp.payment_id WHERE p.user_id=?2 AND p.transaction_id=t.id),0)=?6
    AND COALESCE((SELECT SUM(ROUND(cp.amount_usd*100)) FROM finance_commitment_payments cp JOIN finance_tithe_payments p ON p.id=cp.payment_id WHERE p.user_id=?2 AND p.transaction_id=t.id),0)=?7
    AND ?6+(SELECT SUM(original) FROM requested)<=?4
    AND ?7+(SELECT SUM(usd) FROM requested)<=?5
    AND NOT EXISTS (SELECT 1 FROM requested r LEFT JOIN finance_tithe_commitments cm ON cm.id=r.cid AND cm.user_id=?2
      WHERE cm.id IS NULL OR cm.status='paid' OR r.usd + COALESCE((SELECT SUM(ROUND(cp.amount_usd*100)) FROM finance_commitment_payments cp JOIN finance_tithe_payments p ON p.id=cp.payment_id AND p.user_id=?2 WHERE cp.commitment_id=cm.id),0)>ROUND(cm.total_amount*100))
  )`;
    const bindings = [
      input,
      userId,
      source.transactionId,
      source.amountCents,
      source.amountUsdCents,
      source.allocatedCents,
      source.allocatedUsdCents,
    ];
    const results = await c.env.DB.batch([
      c.env.DB.prepare(
        `${guard} SELECT CASE WHEN EXISTS(SELECT 1 FROM valid) THEN 1 ELSE json_extract('[0]', '$[FINANCE_WRITE_CONFLICT') END AS valid`,
      ).bind(...bindings),
      c.env.DB.prepare(
        `${guard} INSERT INTO finance_tithe_payments (user_id,date,amount_usd,amount_cop,currency,paid_to,type,transaction_id,created_at)
      SELECT ?2,date,amount_in_base,CASE WHEN secondary_currency='COP' THEN amount_in_secondary ELSE NULL END,currency,concept,'both',id,?8 FROM valid
      WHERE NOT EXISTS (SELECT 1 FROM finance_tithe_payments WHERE user_id=?2 AND transaction_id=?3)`,
      ).bind(...bindings, now),
      c.env.DB.prepare(
        `${guard} INSERT INTO finance_commitment_payments (commitment_id,payment_id,amount_usd,amount_original_cents,created_at)
      SELECT r.cid,(SELECT MIN(id) FROM finance_tithe_payments WHERE user_id=?2 AND transaction_id=?3),r.usd/100.0,r.original,?8 FROM requested r WHERE EXISTS (SELECT 1 FROM valid) RETURNING id`,
      ).bind(...bindings, now),
      c.env.DB.prepare(
        `UPDATE finance_tithe_commitments AS cm SET status=CASE WHEN
      COALESCE((SELECT SUM(ROUND(cp.amount_usd*100)) FROM finance_commitment_payments cp JOIN finance_tithe_payments p ON p.id=cp.payment_id AND p.user_id=?1 WHERE cp.commitment_id=cm.id),0)>=ROUND(cm.total_amount*100) THEN 'paid'
      WHEN EXISTS (SELECT 1 FROM finance_commitment_payments cp JOIN finance_tithe_payments p ON p.id=cp.payment_id AND p.user_id=?1 WHERE cp.commitment_id=cm.id) THEN 'partial' ELSE 'pending' END
      WHERE cm.user_id=?1 AND cm.status!='paid' AND cm.id IN (SELECT json_extract(value,'$.commitmentId') FROM json_each(?2))`,
      ).bind(userId, input),
    ]);
    if (results[2]!.results.length !== body.allocations.length)
      return c.json(
        {
          error: {
            code: "allocation_conflict",
            message:
              "El saldo del pago o de un compromiso cambió. Actualiza y revisa los montos.",
          },
        },
        409,
      );
    return c.json({ allocatedCount: body.allocations.length });
  },
);

tithePayments.delete("/:id", async (c) => {
  const userId = currentUserId(c);
  const id = Number(c.req.param("id"));
  const db = getFinanceDb(c.env.DB);
  const payment = await db.query.tithePayments.findFirst({
    where: (p, { eq, and }) => and(eq(p.id, id), eq(p.userId, userId)),
  });
  if (!payment)
    return c.json(
      { error: { code: "not_found", message: "No se encontró el pago." } },
      404,
    );
  // Recompute using the other payments before removing links; all three writes roll back together.
  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE finance_tithe_commitments AS cm SET status=CASE
      WHEN (SELECT COALESCE(SUM(ROUND(cp.amount_usd*100)),0) FROM finance_commitment_payments cp JOIN finance_tithe_payments p ON p.id=cp.payment_id AND p.user_id=?1 WHERE cp.commitment_id=cm.id AND p.id!=?2)>=ROUND(cm.total_amount*100) THEN 'paid'
      WHEN EXISTS(SELECT 1 FROM finance_commitment_payments cp JOIN finance_tithe_payments p ON p.id=cp.payment_id AND p.user_id=?1 WHERE cp.commitment_id=cm.id AND p.id!=?2) THEN 'partial' ELSE 'pending' END
      WHERE cm.user_id=?1 AND cm.id IN (SELECT cp.commitment_id FROM finance_commitment_payments cp JOIN finance_tithe_payments p ON p.id=cp.payment_id AND p.user_id=?1 WHERE p.id=?2)`,
    ).bind(userId, id),
    c.env.DB.prepare(
      `DELETE FROM finance_commitment_payments WHERE payment_id IN (SELECT id FROM finance_tithe_payments WHERE user_id=?1 AND id=?2)`,
    ).bind(userId, id),
    c.env.DB.prepare(
      `DELETE FROM finance_tithe_payments WHERE user_id=?1 AND id=?2`,
    ).bind(userId, id),
  ]);
  return c.json({ success: true });
});

export default tithePayments;
