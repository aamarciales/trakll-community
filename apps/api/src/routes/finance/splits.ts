import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { eq, and, desc, inArray } from "drizzle-orm";
import { splitCreateSchema } from "@timeflow/shared";
import { financeSchema, getFinanceDb } from "../../db/finance-db";
import { requireAuth, type AuthVars } from "../../middleware/auth";
import { currentUserId } from "../../middleware/user-scope";
import { requiresFxRate } from "../../lib/finance/currency";
import { getUserSecondaryCurrency } from "../../lib/finance/fx-rates";
import { proportionalFxAmounts } from "../../lib/finance/split-amounts";

const splits = new Hono<{ Bindings: Env; Variables: AuthVars }>();
splits.use("*", requireAuth);

splits.get("/", async (c) => {
  const userId = currentUserId(c);
  const db = getFinanceDb(c.env.DB);

  const splitRows = await db
    .select()
    .from(financeSchema.splits)
    .where(eq(financeSchema.splits.userId, userId))
    .orderBy(desc(financeSchema.splits.date));

  if (splitRows.length === 0) return c.json([]);

  const splitIds = splitRows.map((s) => s.id);
  const shareRows = await db
    .select({
      id: financeSchema.splitShares.id,
      splitId: financeSchema.splitShares.splitId,
      contactId: financeSchema.splitShares.contactId,
      amount: financeSchema.splitShares.amount,
      currency: financeSchema.splitShares.currency,
      settledAt: financeSchema.splitShares.settledAt,
      incomeTransactionId: financeSchema.splitShares.incomeTransactionId,
      createdAt: financeSchema.splitShares.createdAt,
      contactName: financeSchema.contacts.name,
    })
    .from(financeSchema.splitShares)
    .innerJoin(
      financeSchema.contacts,
      eq(financeSchema.splitShares.contactId, financeSchema.contacts.id),
    )
    .where(
      and(
        inArray(financeSchema.splitShares.splitId, splitIds),
        eq(financeSchema.contacts.userId, userId),
      ),
    );

  const sharesBySplit = new Map<number, typeof shareRows>();
  for (const share of shareRows) {
    const list = sharesBySplit.get(share.splitId) ?? [];
    list.push(share);
    sharesBySplit.set(share.splitId, list);
  }

  return c.json(
    splitRows.map((split) => ({
      ...split,
      shares: sharesBySplit.get(split.id) ?? [],
    })),
  );
});

splits.post("/", zValidator("json", splitCreateSchema), async (c) => {
  const userId = currentUserId(c);
  const body = c.req.valid("json");
  const db = getFinanceDb(c.env.DB);

  if (requiresFxRate(body.currency) && (!body.trm || body.trm <= 1)) {
    return c.json(
      {
        error: `Invalid FX rate for ${body.currency}. Must be greater than 1.`,
      },
      400,
    );
  }

  const contactIds = body.shares.map((s) => s.contactId);
  const contacts = await db
    .select({ id: financeSchema.contacts.id })
    .from(financeSchema.contacts)
    .where(
      and(
        eq(financeSchema.contacts.userId, userId),
        inArray(financeSchema.contacts.id, contactIds),
      ),
    );

  if (contacts.length !== contactIds.length) {
    return c.json(
      { error: { code: "not_found", message: "One or more contacts not found" } },
      404,
    );
  }

  const category = await db
    .select({ id: financeSchema.categories.id })
    .from(financeSchema.categories)
    .where(
      and(
        eq(financeSchema.categories.id, body.categoryId),
        eq(financeSchema.categories.userId, userId),
      ),
    )
    .limit(1);

  if (category.length === 0) {
    return c.json(
      { error: { code: "not_found", message: "Category not found" } },
      404,
    );
  }

  const secondaryCurrency = await getUserSecondaryCurrency(db, userId);
  const trm = body.trm ?? 1;
  const now = new Date().toISOString();
  const myFx = proportionalFxAmounts(
    body.myShare,
    body.totalAmount,
    body.amountInBase,
    body.amountInSecondary,
  );

  const expenseResult = await db
    .insert(financeSchema.transactions)
    .values({
      userId,
      date: body.date,
      type: "expense",
      concept: body.title,
      categoryId: body.categoryId,
      amount: body.myShare,
      currency: body.currency,
      trm,
      amountInBase: myFx.amountInBase,
      amountInSecondary: myFx.amountInSecondary,
      secondaryCurrency: body.secondaryCurrency ?? secondaryCurrency,
      notes: body.notes ?? null,
      isRecurring: false,
      isTitheCalculated: false,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  const expenseTx = expenseResult[0]!;

  const splitResult = await db
    .insert(financeSchema.splits)
    .values({
      userId,
      title: body.title,
      date: body.date,
      totalAmount: body.totalAmount,
      currency: body.currency,
      trm,
      amountInBase: body.amountInBase,
      amountInSecondary: body.amountInSecondary,
      myShare: body.myShare,
      expenseTransactionId: expenseTx.id,
      notes: body.notes ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  const split = splitResult[0]!;

  const shareValues = body.shares.map((share) => ({
    splitId: split.id,
    contactId: share.contactId,
    amount: share.amount,
    currency: body.currency,
    settledAt: null,
    incomeTransactionId: null,
    createdAt: now,
  }));

  const insertedShares = await db
    .insert(financeSchema.splitShares)
    .values(shareValues)
    .returning();

  const contactNames = await db
    .select({
      id: financeSchema.contacts.id,
      name: financeSchema.contacts.name,
    })
    .from(financeSchema.contacts)
    .where(eq(financeSchema.contacts.userId, userId));

  const nameById = new Map(contactNames.map((c) => [c.id, c.name]));

  return c.json(
    {
      ...split,
      shares: insertedShares.map((s) => ({
        ...s,
        contactName: nameById.get(s.contactId) ?? "",
      })),
    },
    201,
  );
});

splits.post("/:splitId/shares/:shareId/settle", async (c) => {
  const userId = currentUserId(c);
  const splitId = parseInt(c.req.param("splitId"), 10);
  const shareId = parseInt(c.req.param("shareId"), 10);
  const db = getFinanceDb(c.env.DB);
  const now = new Date().toISOString();

  const rows = await db
    .select({
      share: financeSchema.splitShares,
      split: financeSchema.splits,
      contactName: financeSchema.contacts.name,
    })
    .from(financeSchema.splitShares)
    .innerJoin(
      financeSchema.splits,
      eq(financeSchema.splitShares.splitId, financeSchema.splits.id),
    )
    .innerJoin(
      financeSchema.contacts,
      eq(financeSchema.splitShares.contactId, financeSchema.contacts.id),
    )
    .where(
      and(
        eq(financeSchema.splitShares.id, shareId),
        eq(financeSchema.splitShares.splitId, splitId),
        eq(financeSchema.splits.userId, userId),
        eq(financeSchema.contacts.userId, userId),
      ),
    )
    .limit(1);

  if (rows.length === 0) {
    return c.json({ error: { code: "not_found", message: "Share not found" } }, 404);
  }

  const { share, split, contactName } = rows[0]!;
  if (share.settledAt != null) {
    return c.json(
      { error: { code: "conflict", message: "Share already settled" } },
      409,
    );
  }

  const secondaryCurrency = await getUserSecondaryCurrency(db, userId);
  const incomeFx = proportionalFxAmounts(
    share.amount,
    split.totalAmount,
    split.amountInBase,
    split.amountInSecondary,
  );

  const incomeCategories = await db
    .select({ id: financeSchema.categories.id })
    .from(financeSchema.categories)
    .where(
      and(
        eq(financeSchema.categories.userId, userId),
        eq(financeSchema.categories.type, "income"),
      ),
    )
    .limit(1);

  const categoryId = incomeCategories[0]?.id;
  if (!categoryId) {
    return c.json(
      {
        error: {
          code: "validation",
          message: "No income category available for reimbursement",
        },
      },
      400,
    );
  }

  const incomeResult = await db
    .insert(financeSchema.transactions)
    .values({
      userId,
      date: now.slice(0, 10),
      type: "income",
      concept: `Reembolso: ${split.title} (${contactName})`,
      categoryId,
      amount: share.amount,
      currency: share.currency,
      trm: split.trm,
      amountInBase: incomeFx.amountInBase,
      amountInSecondary: incomeFx.amountInSecondary,
      secondaryCurrency,
      notes: null,
      isRecurring: false,
      isTitheCalculated: false,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  const incomeTx = incomeResult[0]!;

  const updated = await db
    .update(financeSchema.splitShares)
    .set({
      settledAt: now,
      incomeTransactionId: incomeTx.id,
    })
    .where(eq(financeSchema.splitShares.id, shareId))
    .returning();

  return c.json({
    share: { ...updated[0], contactName },
    incomeTransaction: incomeTx,
  });
});

export default splits;
