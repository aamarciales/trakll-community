import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { eq, and, desc, inArray } from "drizzle-orm";
import {
  sharedCommitmentContributeSchema,
  sharedCommitmentCreateSchema,
} from "@timeflow/shared";
import { financeSchema, getFinanceDb } from "../../db/finance-db";
import { requireAuth, type AuthVars } from "../../middleware/auth";
import { currentUserId } from "../../middleware/user-scope";
import { assertAllMembersConnected } from "../../lib/finance/connections";
import { requiresFxRate } from "../../lib/finance/currency";
import { getUserSecondaryCurrency } from "../../lib/finance/fx-rates";
import { proportionalFxAmounts } from "../../lib/finance/split-amounts";
import { reconcileStaleSharedContributions } from "../../lib/finance/shared-commitment-contribution";
import { resolveUserDisplayName } from "../../lib/finance/user-email";

const sharedCommitments = new Hono<{ Bindings: Env; Variables: AuthVars }>();
sharedCommitments.use("*", requireAuth);

async function loadCommitmentWithMembers(
  db: ReturnType<typeof getFinanceDb>,
  commitmentId: number,
  env: Env,
) {
  const rows = await db
    .select()
    .from(financeSchema.sharedCommitments)
    .where(eq(financeSchema.sharedCommitments.id, commitmentId))
    .limit(1);

  if (rows.length === 0) return null;

  const commitment = rows[0]!;
  const memberRows = await db
    .select()
    .from(financeSchema.sharedCommitmentMembers)
    .where(eq(financeSchema.sharedCommitmentMembers.commitmentId, commitmentId));

  const members = await Promise.all(
    memberRows.map(async (m) => ({
      id: m.id,
      commitmentId: m.commitmentId,
      userId: m.userId,
      shareAmount: m.shareAmount,
      contributedAt: m.contributedAt,
      expenseTransactionId: m.expenseTransactionId,
      createdAt: m.createdAt,
      displayName: await resolveUserDisplayName(env, m.userId),
    })),
  );

  return { ...commitment, members };
}

sharedCommitments.get("/", async (c) => {
  const userId = currentUserId(c);
  const db = getFinanceDb(c.env.DB);

  await reconcileStaleSharedContributions(db, userId);

  const myMemberships = await db
    .select({ commitmentId: financeSchema.sharedCommitmentMembers.commitmentId })
    .from(financeSchema.sharedCommitmentMembers)
    .where(eq(financeSchema.sharedCommitmentMembers.userId, userId));

  if (myMemberships.length === 0) return c.json([]);

  const commitmentIds = [
    ...new Set(myMemberships.map((m) => m.commitmentId)),
  ];

  const commitments = await db
    .select()
    .from(financeSchema.sharedCommitments)
    .where(inArray(financeSchema.sharedCommitments.id, commitmentIds))
    .orderBy(desc(financeSchema.sharedCommitments.createdAt));

  const allMembers = await db
    .select()
    .from(financeSchema.sharedCommitmentMembers)
    .where(
      inArray(financeSchema.sharedCommitmentMembers.commitmentId, commitmentIds),
    );

  const membersByCommitment = new Map<number, typeof allMembers>();
  for (const member of allMembers) {
    const list = membersByCommitment.get(member.commitmentId) ?? [];
    list.push(member);
    membersByCommitment.set(member.commitmentId, list);
  }

  const result = await Promise.all(
    commitments.map(async (commitment) => {
      const memberRows = membersByCommitment.get(commitment.id) ?? [];
      const members = await Promise.all(
        memberRows.map(async (m) => ({
          id: m.id,
          commitmentId: m.commitmentId,
          userId: m.userId,
          shareAmount: m.shareAmount,
          contributedAt: m.contributedAt,
          expenseTransactionId: m.expenseTransactionId,
          createdAt: m.createdAt,
          displayName: await resolveUserDisplayName(c.env, m.userId),
        })),
      );
      return { ...commitment, members };
    }),
  );

  return c.json(result);
});

sharedCommitments.post(
  "/",
  zValidator("json", sharedCommitmentCreateSchema),
  async (c) => {
    const userId = currentUserId(c);
    const body = c.req.valid("json");
    const db = getFinanceDb(c.env.DB);
    const now = new Date().toISOString();

    if (requiresFxRate(body.currency) && (!body.trm || body.trm <= 1)) {
      return c.json(
        {
          error: `Invalid FX rate for ${body.currency}. Must be greater than 1.`,
        },
        400,
      );
    }

    const memberIds = body.members.map((m) => m.userId);
    if (!memberIds.includes(userId)) {
      return c.json(
        {
          error: {
            code: "validation",
            message: "Creator must be included in members",
          },
        },
        400,
      );
    }

    const connected = await assertAllMembersConnected(db, userId, memberIds);
    if (!connected) {
      return c.json(
        {
          error: {
            code: "forbidden",
            message: "All members must have an accepted connection with you",
          },
        },
        403,
      );
    }

    const secondaryCurrency = await getUserSecondaryCurrency(db, userId);
    const trm = body.trm ?? 1;

    const commitmentResult = await db
      .insert(financeSchema.sharedCommitments)
      .values({
        createdByUserId: userId,
        title: body.title,
        dueDate: body.dueDate ?? null,
        totalAmount: body.totalAmount,
        currency: body.currency,
        trm,
        amountInBase: body.amountInBase,
        amountInSecondary: body.amountInSecondary,
        secondaryCurrency: body.secondaryCurrency ?? secondaryCurrency,
        notes: body.notes ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    const commitment = commitmentResult[0]!;

    const memberValues = body.members.map((m) => ({
      commitmentId: commitment.id,
      userId: m.userId,
      shareAmount: m.shareAmount,
      contributedAt: null,
      expenseTransactionId: null,
      createdAt: now,
    }));

    const insertedMembers = await db
      .insert(financeSchema.sharedCommitmentMembers)
      .values(memberValues)
      .returning();

    const members = await Promise.all(
      insertedMembers.map(async (m) => ({
        id: m.id,
        commitmentId: m.commitmentId,
        userId: m.userId,
        shareAmount: m.shareAmount,
        contributedAt: m.contributedAt,
        expenseTransactionId: m.expenseTransactionId,
        createdAt: m.createdAt,
        displayName: await resolveUserDisplayName(c.env, m.userId),
      })),
    );

    return c.json({ ...commitment, members }, 201);
  },
);

sharedCommitments.post(
  "/:id/contribute",
  zValidator("json", sharedCommitmentContributeSchema),
  async (c) => {
    const userId = currentUserId(c);
    const commitmentId = parseInt(c.req.param("id"), 10);
    const body = c.req.valid("json");
    const db = getFinanceDb(c.env.DB);
    const now = new Date().toISOString();

    const commitmentRows = await db
      .select()
      .from(financeSchema.sharedCommitments)
      .where(eq(financeSchema.sharedCommitments.id, commitmentId))
      .limit(1);

    if (commitmentRows.length === 0) {
      return c.json(
        { error: { code: "not_found", message: "Commitment not found" } },
        404,
      );
    }

    const commitment = commitmentRows[0]!;

    const memberRows = await db
      .select()
      .from(financeSchema.sharedCommitmentMembers)
      .where(
        and(
          eq(financeSchema.sharedCommitmentMembers.commitmentId, commitmentId),
          eq(financeSchema.sharedCommitmentMembers.userId, userId),
        ),
      )
      .limit(1);

    if (memberRows.length === 0) {
      return c.json(
        { error: { code: "forbidden", message: "You are not a member" } },
        403,
      );
    }

    const member = memberRows[0]!;
    if (member.contributedAt != null) {
      return c.json(
        { error: { code: "conflict", message: "Already contributed" } },
        409,
      );
    }

    const category = await db
      .select({ id: financeSchema.categories.id })
      .from(financeSchema.categories)
      .where(
        and(
          eq(financeSchema.categories.id, body.categoryId),
          eq(financeSchema.categories.userId, userId),
          eq(financeSchema.categories.type, "expense"),
        ),
      )
      .limit(1);

    if (category.length === 0) {
      return c.json(
        { error: { code: "not_found", message: "Expense category not found" } },
        404,
      );
    }

    const secondaryCurrency = await getUserSecondaryCurrency(db, userId);
    const memberFx = proportionalFxAmounts(
      member.shareAmount,
      commitment.totalAmount,
      commitment.amountInBase,
      commitment.amountInSecondary,
    );

    const expenseResult = await db
      .insert(financeSchema.transactions)
      .values({
        userId,
        date: now.slice(0, 10),
        type: "expense",
        concept: commitment.title,
        categoryId: body.categoryId,
        amount: member.shareAmount,
        currency: commitment.currency,
        trm: commitment.trm,
        amountInBase: memberFx.amountInBase,
        amountInSecondary: memberFx.amountInSecondary,
        secondaryCurrency:
          commitment.secondaryCurrency ?? secondaryCurrency,
        notes: commitment.notes,
        isRecurring: false,
        isTitheCalculated: false,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    const expenseTx = expenseResult[0]!;

    await db
      .update(financeSchema.sharedCommitmentMembers)
      .set({
        contributedAt: now,
        expenseTransactionId: expenseTx.id,
      })
      .where(eq(financeSchema.sharedCommitmentMembers.id, member.id));

    const full = await loadCommitmentWithMembers(db, commitmentId, c.env);
    return c.json({ commitment: full, expenseTransaction: expenseTx });
  },
);

sharedCommitments.delete("/:id", async (c) => {
  const userId = currentUserId(c);
  const commitmentId = parseInt(c.req.param("id"), 10);
  const db = getFinanceDb(c.env.DB);

  const rows = await db
    .select()
    .from(financeSchema.sharedCommitments)
    .where(eq(financeSchema.sharedCommitments.id, commitmentId))
    .limit(1);

  if (rows.length === 0) {
    return c.json(
      { error: { code: "not_found", message: "Commitment not found" } },
      404,
    );
  }

  const commitment = rows[0]!;
  if (commitment.createdByUserId !== userId) {
    return c.json({ error: { code: "forbidden", message: "Not the creator" } }, 403);
  }

  const members = await db
    .select()
    .from(financeSchema.sharedCommitmentMembers)
    .where(eq(financeSchema.sharedCommitmentMembers.commitmentId, commitmentId));

  const hasContributions = members.some((m) => m.contributedAt != null);
  if (hasContributions) {
    return c.json(
      {
        error: {
          code: "conflict",
          message: "Cannot delete after contributions were recorded",
        },
      },
      409,
    );
  }

  await db
    .delete(financeSchema.sharedCommitmentMembers)
    .where(eq(financeSchema.sharedCommitmentMembers.commitmentId, commitmentId));
  await db
    .delete(financeSchema.sharedCommitments)
    .where(eq(financeSchema.sharedCommitments.id, commitmentId));

  return c.body(null, 204);
});

export default sharedCommitments;
