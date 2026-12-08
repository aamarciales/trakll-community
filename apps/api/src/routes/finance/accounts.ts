import { zValidator } from "@hono/zod-validator";
import {
  financeAccountCreateSchema,
  financeAccountUpdateSchema,
  financeBalanceConfirmationSchema,
} from "@timeflow/shared";
import { and, eq, isNull, sql } from "drizzle-orm";
import { Hono } from "hono";
import { financeSchema, getFinanceDb } from "../../db/finance-db";
import { requireAuth, type AuthVars } from "../../middleware/auth";
import { currentUserId } from "../../middleware/user-scope";
import { calculateAccountBalance } from "../../lib/finance/account-balance";

const accounts = new Hono<{ Bindings: Env; Variables: AuthVars }>();
accounts.use("*", requireAuth);

accounts.get("/", async (c) => {
  const userId = currentUserId(c);
  const db = getFinanceDb(c.env.DB);
  const [rows, transactions] = await Promise.all([
    db.query.accounts.findMany({
      where: (a, { eq, and, isNull }) =>
        and(eq(a.userId, userId), isNull(a.archivedAt)),
      orderBy: (a, { asc }) => [asc(a.name)],
    }),
    db.query.transactions.findMany({
      where: (t, { eq }) => eq(t.userId, userId),
      columns: {
        id: true,
        accountId: true,
        date: true,
        amount: true,
        currency: true,
        amountInBase: true,
        amountInSecondary: true,
        secondaryCurrency: true,
        accountAmount: true,
        type: true,
        flowDirection: true,
        reconciliationStatus: true,
      },
    }),
  ]);

  return c.json(
    rows.map((account) => {
      return {
        ...account,
        currentBalance: calculateAccountBalance(account, transactions),
      };
    }),
  );
});

accounts.post(
  "/",
  zValidator("json", financeAccountCreateSchema),
  async (c) => {
    const userId = currentUserId(c);
    const body = c.req.valid("json");
    const now = new Date().toISOString();
    const db = getFinanceDb(c.env.DB);
    const [created] = await db
      .insert(financeSchema.accounts)
      .values({
        id: body.id ?? crypto.randomUUID(),
        userId,
        name: body.name,
        institution: body.institution ?? null,
        country: body.country?.toUpperCase() ?? null,
        currency: body.currency,
        openingBalance: body.openingBalance,
        openingBalanceDate: body.openingBalanceDate,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    if (!created) return c.json({ error: "Account could not be created" }, 500);
    return c.json({ ...created, currentBalance: created.openingBalance }, 201);
  },
);

accounts.put(
  "/:id/balance",
  zValidator("json", financeBalanceConfirmationSchema),
  async (c) => {
    const userId = currentUserId(c);
    const id = c.req.param("id");
    const checkpoint = c.req.valid("json");
    // UTC tomorrow accommodates local calendar dates near the date line.
    const latestDate = new Date(Date.now() + 86_400_000)
      .toISOString()
      .slice(0, 10);
    if (checkpoint.asOfDate > latestDate)
      return c.json({ error: "Balance date cannot be in the future" }, 400);
    const db = getFinanceDb(c.env.DB);
    const [updated] = await db
      .update(financeSchema.accounts)
      .set({
        // Capture the movement frontier in the same statement as the balance.
        balanceCheckpoint:
          checkpoint.mode === "current"
            ? sql`json_set(${JSON.stringify(checkpoint)}, '$.throughTransactionId', (SELECT coalesce(max(id), 0) FROM finance_transactions WHERE user_id = ${userId}), '$.excludedTransactionIds', json('[]'))`
            : checkpoint,
        updatedAt: new Date().toISOString(),
      })
      .where(
        and(
          eq(financeSchema.accounts.id, id),
          eq(financeSchema.accounts.userId, userId),
          isNull(financeSchema.accounts.archivedAt),
        ),
      )
      .returning();
    if (!updated) return c.json({ error: "Account not found" }, 404);
    return c.json(updated);
  },
);

accounts.put(
  "/:id",
  zValidator("json", financeAccountUpdateSchema),
  async (c) => {
    const userId = currentUserId(c);
    const id = c.req.param("id");
    const body = c.req.valid("json");
    const db = getFinanceDb(c.env.DB);
    const existing = await db.query.accounts.findFirst({
      where: (a, { eq, and }) => and(eq(a.id, id), eq(a.userId, userId)),
    });
    if (!existing) return c.json({ error: "Not found" }, 404);

    if (body.currency !== undefined && body.currency !== existing.currency) {
      const [linkedTransaction, linkedImport] = await Promise.all([
        db.query.transactions.findFirst({
          where: (row, { eq, and }) =>
            and(eq(row.userId, userId), eq(row.accountId, id)),
          columns: { id: true },
        }),
        db.query.statementImports.findFirst({
          where: (row, { eq, and }) =>
            and(eq(row.userId, userId), eq(row.accountId, id)),
          columns: { id: true },
        }),
      ]);
      if (linkedTransaction || linkedImport || existing.balanceCheckpoint) {
        return c.json(
          {
            error:
              "Account currency cannot change after transactions or statements exist",
          },
          409,
        );
      }
    }

    const [updated] = await db
      .update(financeSchema.accounts)
      .set({
        ...(body.name !== undefined && { name: body.name }),
        ...(body.institution !== undefined && {
          institution: body.institution,
        }),
        ...(body.country !== undefined && {
          country: body.country?.toUpperCase() ?? null,
        }),
        ...(body.currency !== undefined && { currency: body.currency }),
        ...((body.openingBalance !== undefined &&
          body.openingBalance !== existing.openingBalance) ||
        (body.openingBalanceDate !== undefined &&
          body.openingBalanceDate !== existing.openingBalanceDate)
          ? { balanceCheckpoint: null }
          : {}),
        ...(body.openingBalance !== undefined && {
          openingBalance: body.openingBalance,
        }),
        ...(body.openingBalanceDate !== undefined && {
          openingBalanceDate: body.openingBalanceDate,
        }),
        ...(body.archived !== undefined && {
          archivedAt: body.archived ? new Date().toISOString() : null,
        }),
        updatedAt: new Date().toISOString(),
      })
      .where(
        and(
          eq(financeSchema.accounts.id, id),
          eq(financeSchema.accounts.userId, userId),
        ),
      )
      .returning();
    return c.json(updated);
  },
);

accounts.delete("/:id", async (c) => {
  const userId = currentUserId(c);
  const id = c.req.param("id");
  const db = getFinanceDb(c.env.DB);
  const [archived] = await db
    .update(financeSchema.accounts)
    .set({
      archivedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    .where(
      and(
        eq(financeSchema.accounts.id, id),
        eq(financeSchema.accounts.userId, userId),
        isNull(financeSchema.accounts.archivedAt),
      ),
    )
    .returning();
  if (!archived) return c.json({ error: "Not found" }, 404);
  return c.json({ success: true });
});

export default accounts;
