import { zValidator } from "@hono/zod-validator";
import {
  financeStatementCommitSchema,
  financeStatementPreviewSchema,
  type FinanceStatementDecision,
} from "@timeflow/shared";
import { and, eq } from "drizzle-orm";
import { Hono } from "hono";
import { financeSchema, getFinanceDb } from "../../db/finance-db";
import {
  calculateStatementClosingBalance,
  prepareStatementRows,
  statementMatchKind,
  roundMoney,
  type PreparedStatementRow,
} from "../../lib/finance/statement-import";
import { requireAuth, type AuthVars } from "../../middleware/auth";
import { currentUserId } from "../../middleware/user-scope";

const statementImports = new Hono<{ Bindings: Env; Variables: AuthVars }>();
statementImports.use("*", requireAuth);

statementImports.get("/", async (c) => {
  const userId = currentUserId(c);
  const db = getFinanceDb(c.env.DB);
  const rows = await db.query.statementImports.findMany({
    where: (i, { eq }) => eq(i.userId, userId),
    orderBy: (i, { desc }) => [desc(i.periodEnd), desc(i.createdAt)],
  });
  return c.json(rows);
});

statementImports.get("/:id", async (c) => {
  const userId = currentUserId(c);
  const id = c.req.param("id");
  const db = getFinanceDb(c.env.DB);
  const row = await db.query.statementImports.findFirst({
    where: (i, { eq, and }) => and(eq(i.id, id), eq(i.userId, userId)),
  });
  if (!row) return c.json({ error: "Not found" }, 404);
  const transactions = await db.query.transactions.findMany({
    where: (t, { eq, and }) =>
      and(eq(t.userId, userId), eq(t.statementImportId, id)),
    orderBy: (t, { desc }) => [desc(t.date), desc(t.id)],
  });
  return c.json({ ...row, transactions });
});

statementImports.post(
  "/preview",
  zValidator("json", financeStatementPreviewSchema),
  async (c) => {
    const userId = currentUserId(c);
    const body = c.req.valid("json");
    const db = getFinanceDb(c.env.DB);
    const account = await db.query.accounts.findFirst({
      where: (a, { eq, and }) =>
        and(eq(a.id, body.accountId), eq(a.userId, userId)),
    });
    if (!account || account.archivedAt) {
      return c.json({ error: "Account not found" }, 404);
    }
    if (body.rows.some((row) => row.currency !== account.currency)) {
      return c.json(
        { error: "Statement currency must match the account" },
        400,
      );
    }

    const categoryIds = [...new Set(body.rows.map((row) => row.categoryId))];
    const categories = await db.query.categories.findMany({
      where: (category, { eq }) => eq(category.userId, userId),
      columns: { id: true },
    });
    if (
      categoryIds.some(
        (id) => !categories.some((category) => category.id === id),
      )
    ) {
      return c.json({ error: "One or more categories are invalid" }, 400);
    }

    const existing = await db.query.transactions.findMany({
      where: (tx, { eq }) => eq(tx.userId, userId),
    });
    const preparedRows = await prepareStatementRows(
      body.rows,
      body.accountId,
      existing,
    );

    const calculatedClosingBalance = calculateStatementClosingBalance(
      body.openingBalance,
      preparedRows,
    );
    const difference = roundMoney(
      body.closingBalance - calculatedClosingBalance,
    );
    const duplicateCount = preparedRows.filter(
      (row) => row.duplicateTransactionId != null,
    ).length;
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const [created] = await db
      .insert(financeSchema.statementImports)
      .values({
        id,
        userId,
        accountId: body.accountId,
        institution: body.institution ?? account.institution,
        fileName: body.fileName,
        fileUrl: body.fileUrl ?? null,
        periodStart: body.periodStart,
        periodEnd: body.periodEnd,
        currency: account.currency,
        openingBalance: body.openingBalance,
        closingBalance: body.closingBalance,
        calculatedClosingBalance,
        difference,
        previewRows: preparedRows,
        rowCount: preparedRows.length,
        duplicateCount,
        pendingCount: preparedRows.length - duplicateCount,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    return c.json(created, 201);
  },
);

statementImports.post(
  "/:id/commit",
  zValidator("json", financeStatementCommitSchema),
  async (c) => {
    const userId = currentUserId(c);
    const id = c.req.param("id");
    const body = c.req.valid("json");
    const db = getFinanceDb(c.env.DB);
    const statement = await db.query.statementImports.findFirst({
      where: (i, { eq, and }) => and(eq(i.id, id), eq(i.userId, userId)),
    });
    if (!statement) return c.json({ error: "Not found" }, 404);
    if (statement.status !== "draft") return c.json(statement);
    const account = await db.query.accounts.findFirst({
      where: (a, { eq, and }) =>
        and(eq(a.id, statement.accountId), eq(a.userId, userId)),
    });
    if (
      !account ||
      account.archivedAt ||
      account.currency !== statement.currency
    )
      return c.json({ error: "Account is unavailable" }, 409);
    const existing = await db.query.transactions.findMany({
      where: (tx, { eq }) => eq(tx.userId, userId),
    });
    const allRows = statement.previewRows as PreparedStatementRow[];
    const selected = body.rowIds ? new Set(body.rowIds) : null;
    const decisions = new Map(
      body.decisions?.map((decision) => [decision.rowId, decision]),
    );
    const rowIds = new Set(allRows.map((row) => row.rowId));
    if (
      [...(selected ?? []), ...decisions.keys()].some(
        (rowId) => !rowIds.has(rowId),
      )
    )
      return c.json({ error: "Unknown statement row" }, 400);
    const now = new Date().toISOString();
    const newRows: Array<typeof financeSchema.transactions.$inferInsert> = [];
    const matchedIds = new Set<number>();
    const seen = new Set<string>();
    const matchUpdates = [];
    let duplicateCount = 0;
    const resolvedRows: PreparedStatementRow[] = [];
    for (const row of allRows) {
      const currentDuplicate = existing.find(
        (tx) =>
          tx.accountId === statement.accountId &&
          tx.fingerprint === row.fingerprint,
      );
      if (currentDuplicate || seen.has(row.fingerprint)) {
        duplicateCount++;
        if (currentDuplicate) matchedIds.add(currentDuplicate.id);
        resolvedRows.push({
          ...row,
          duplicateTransactionId: currentDuplicate?.id ?? -1,
        });
        continue;
      }
      seen.add(row.fingerprint);
      const decision: FinanceStatementDecision | undefined =
        decisions.get(row.rowId) ??
        (row.matchedTransactionId
          ? {
              rowId: row.rowId,
              action: "match",
              transactionId: row.matchedTransactionId,
            }
          : undefined);
      if (
        (selected && !selected.has(row.rowId)) ||
        decision?.action === "skip"
      ) {
        resolvedRows.push(row);
        continue;
      }
      const currentCandidates = existing.filter(
        (tx) =>
          !matchedIds.has(tx.id) &&
          statementMatchKind(row, statement.accountId, tx) != null,
      );
      const knownIds = new Set(
        row.matchCandidates?.map((candidate) => candidate.id),
      );
      if (currentCandidates.some((candidate) => !knownIds.has(candidate.id)))
        return c.json(
          {
            error: "New matching movements were recorded. Refresh the preview.",
          },
          409,
        );
      if (!decision && (row.matchCandidates?.length ?? 0) > 0)
        return c.json(
          { error: "Review possible duplicates before importing" },
          409,
        );
      if (decision?.action === "match") {
        const candidate = existing.find(
          (tx) => tx.id === decision.transactionId,
        );
        if (
          !candidate ||
          matchedIds.has(candidate.id) ||
          statementMatchKind(row, statement.accountId, candidate) == null
        )
          return c.json(
            {
              error:
                "The selected movement is no longer available. Refresh the preview.",
            },
            409,
          );
        matchedIds.add(candidate.id);
        if (candidate.statementImportId || candidate.fingerprint) {
          duplicateCount++;
          resolvedRows.push({
            ...row,
            duplicateTransactionId: candidate.id,
            matchedTransactionId: null,
          });
          continue;
        }
        // Link the existing record: preserve attachments, classification, FX,
        // description and debt/tithe links already recorded by the user.
        matchUpdates.push(
          db
            .update(financeSchema.transactions)
            .set({
              date: row.date,
              accountId: statement.accountId,
              statementImportId: id,
              fingerprint: row.fingerprint,
              externalReference:
                row.externalReference ?? candidate.externalReference,
              flowDirection: row.flowDirection,
              reconciliationStatus: "reconciled",
              updatedAt: now,
            })
            .where(
              and(
                eq(financeSchema.transactions.userId, userId),
                eq(financeSchema.transactions.id, candidate.id),
              ),
            ),
        );
        resolvedRows.push({ ...row, matchedTransactionId: candidate.id });
        continue;
      }
      resolvedRows.push({ ...row, matchedTransactionId: null });
      newRows.push({
        userId,
        date: row.date,
        type:
          row.suggestedType ??
          (row.flowDirection === "inflow" ? "income" : "expense"),
        concept: row.concept,
        categoryId: row.categoryId,
        amount: Math.abs(row.signedAmount),
        accountAmount: Math.abs(row.signedAmount),
        currency: row.currency,
        trm: row.trm,
        amountInBase: row.amountInBase,
        amountInSecondary: row.amountInSecondary,
        secondaryCurrency: row.secondaryCurrency ?? null,
        notes: row.notes ?? null,
        accountId: statement.accountId,
        statementImportId: id,
        externalReference: row.externalReference ?? null,
        fingerprint: row.fingerprint,
        reconciliationStatus: "unreconciled",
        flowDirection: row.flowDirection,
        titheExemption:
          row.flowDirection === "inflow"
            ? (row.titheExemption ?? "already_tithed")
            : (row.titheExemption ?? null),
        isTitheCalculated: false,
        createdAt: now,
        updatedAt: now,
      });
    }
    const statementUpdate = db
      .update(financeSchema.statementImports)
      .set({
        status: "imported",
        createdCount: newRows.length,
        pendingCount: newRows.length,
        duplicateCount,
        previewRows: resolvedRows,
        updatedAt: now,
      })
      .where(
        and(
          eq(financeSchema.statementImports.id, id),
          eq(financeSchema.statementImports.userId, userId),
        ),
      );
    const prepare = (query: {
      toSQL(): { sql: string; params: unknown[] };
    }) => {
      const compiled = query.toSQL();
      return c.env.DB.prepare(compiled.sql).bind(...compiled.params);
    };
    // Assertions run inside the same D1 transaction as all mutations. Any
    // concurrent import or movement edit aborts the whole batch, including links.
    const maxId = Math.max(0, ...existing.map((tx) => tx.id));
    const revision = existing.reduce(
      (latest, tx) => (tx.updatedAt > latest ? tx.updatedAt : latest),
      "",
    );
    const batch = [
      c.env.DB.prepare(
        "SELECT CASE WHEN EXISTS (SELECT 1 FROM finance_statement_imports WHERE user_id = ? AND id = ? AND status = 'draft') THEN 1 ELSE json('stale_import') END",
      ).bind(userId, id),
      c.env.DB.prepare(
        "SELECT CASE WHEN count(*) = ? AND coalesce(max(id), 0) = ? AND coalesce(max(updated_at), '') = ? THEN 1 ELSE json('stale_movements') END FROM finance_transactions WHERE user_id = ?",
      ).bind(existing.length, maxId, revision, userId),
      ...matchUpdates.map(prepare),
    ];
    if (newRows.length) {
      // A JSON rowset avoids SQLite's bound-parameter limit on monthly uploads.
      const fields = {
        user_id: "userId",
        date: "date",
        type: "type",
        concept: "concept",
        category_id: "categoryId",
        amount: "amount",
        account_amount: "accountAmount",
        currency: "currency",
        trm: "trm",
        amount_in_base: "amountInBase",
        amount_in_secondary: "amountInSecondary",
        secondary_currency: "secondaryCurrency",
        notes: "notes",
        account_id: "accountId",
        statement_import_id: "statementImportId",
        external_reference: "externalReference",
        fingerprint: "fingerprint",
        reconciliation_status: "reconciliationStatus",
        flow_direction: "flowDirection",
        tithe_exemption: "titheExemption",
        is_tithe_calculated: "isTitheCalculated",
        created_at: "createdAt",
        updated_at: "updatedAt",
      };
      const insertSql = `INSERT INTO finance_transactions (${Object.keys(fields).join(", ")}) SELECT ${Object.values(
        fields,
      )
        .map((field) => `json_extract(value, '$.${field}')`)
        .join(", ")} FROM json_each(?)`;
      batch.push(c.env.DB.prepare(insertSql).bind(JSON.stringify(newRows)));
      // These late statement rows were already reflected in the confirmed balance.
      // The guarded pre-import max ID excludes manually recorded matches, whose
      // movements must continue to affect a current checkpoint after linking.
      batch.push(
        c.env.DB.prepare(
          `
        UPDATE finance_accounts AS account
        SET balance_checkpoint = json_set(
          account.balance_checkpoint,
          '$.excludedTransactionIds',
          json((
            SELECT json_group_array(transaction_id)
            FROM (
              SELECT CAST(value AS INTEGER) AS transaction_id
              FROM json_each(coalesce(json_extract(account.balance_checkpoint, '$.excludedTransactionIds'), '[]'))
              UNION
              SELECT tx.id AS transaction_id
              FROM finance_transactions AS tx
              WHERE tx.user_id = account.user_id
                AND tx.account_id = account.id
                AND tx.statement_import_id = ?
                AND tx.id > ?
                AND tx.id > coalesce(json_extract(account.balance_checkpoint, '$.throughTransactionId'), 0)
                AND tx.date = json_extract(account.balance_checkpoint, '$.asOfDate')
              ORDER BY transaction_id
            )
          ))
        ), updated_at = ?
        WHERE account.user_id = ? AND account.id = ?
          AND json_extract(account.balance_checkpoint, '$.mode') = 'current'
          AND EXISTS (
            SELECT 1 FROM finance_transactions AS tx
            WHERE tx.user_id = account.user_id
              AND tx.account_id = account.id
              AND tx.statement_import_id = ?
              AND tx.id > ?
              AND tx.id > coalesce(json_extract(account.balance_checkpoint, '$.throughTransactionId'), 0)
              AND tx.date = json_extract(account.balance_checkpoint, '$.asOfDate')
          )
      `,
        ).bind(id, maxId, now, userId, statement.accountId, id, maxId),
      );
    }
    batch.push(prepare(statementUpdate));
    try {
      await c.env.DB.batch(batch);
    } catch {
      const latest = await db.query.statementImports.findFirst({
        where: (i, { eq, and }) => and(eq(i.id, id), eq(i.userId, userId)),
      });
      if (latest && latest.status !== "draft") return c.json(latest);
      return c.json(
        { error: "The preview is stale. Refresh it before importing." },
        409,
      );
    }
    const updated = await db.query.statementImports.findFirst({
      where: (entry, { eq, and }) =>
        and(eq(entry.id, id), eq(entry.userId, userId)),
    });
    return c.json(updated);
  },
);

statementImports.post("/:id/reconcile", async (c) => {
  const userId = currentUserId(c);
  const id = c.req.param("id");
  const db = getFinanceDb(c.env.DB);
  const statement = await db.query.statementImports.findFirst({
    where: (i, { eq, and }) => and(eq(i.id, id), eq(i.userId, userId)),
  });
  if (!statement) return c.json({ error: "Not found" }, 404);
  const pending = await db.query.transactions.findMany({
    where: (tx, { eq, and }) =>
      and(
        eq(tx.userId, userId),
        eq(tx.statementImportId, id),
        eq(tx.reconciliationStatus, "unreconciled"),
      ),
    columns: { id: true },
  });
  if (Math.abs(statement.difference) > 0.01 || pending.length > 0) {
    return c.json(
      { error: "The statement still has a balance difference or pending rows" },
      409,
    );
  }
  const [updated] = await db
    .update(financeSchema.statementImports)
    .set({
      status: "reconciled",
      pendingCount: 0,
      updatedAt: new Date().toISOString(),
    })
    .where(
      and(
        eq(financeSchema.statementImports.id, id),
        eq(financeSchema.statementImports.userId, userId),
      ),
    )
    .returning();
  return c.json(updated);
});

export default statementImports;
