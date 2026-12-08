import { env } from "cloudflare:test";
import { describe, expect, it, vi } from "vitest";
import { Hono, type Context, type Next } from "hono";
import type {
  FinancePreparedStatementRow,
  FinanceStatementRow,
} from "@timeflow/shared";
import { eq } from "drizzle-orm";
import { financeSchema, getFinanceDb } from "../../db/finance-db";

vi.mock("../../middleware/auth", () => ({
  requireAuth: (
    c: Context<{ Bindings: Env; Variables: { userId: string } }>,
    next: Next,
  ) => {
    c.set("userId", c.req.header("x-test-user") ?? "test");
    return next();
  },
}));
import statementRoute from "./statement-imports";
import accountsRoute from "./accounts";
const app = new Hono<{ Bindings: Env }>();
app.route("/statements", statementRoute);
app.route("/accounts", accountsRoute);
const db = getFinanceDb(env.DB);
function request(user: string, path: string, body?: unknown, method = "POST") {
  return app.request(
    path,
    {
      method,
      headers: { "Content-Type": "application/json", "x-test-user": user },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    },
    env,
  );
}
async function setup() {
  const user = crypto.randomUUID();
  const accountId = crypto.randomUUID();
  await request(user, "/accounts", {
    id: accountId,
    name: "Test account",
    currency: "USD",
    openingBalance: 100,
    openingBalanceDate: "2026-08-01",
  });
  const [category] = await db
    .insert(financeSchema.categories)
    .values({
      userId: user,
      name: "Other",
      color: "#000000",
      icon: "wallet",
      type: "expense",
      isSystem: true,
    })
    .returning();
  const row = {
    rowId: "1",
    date: "2026-08-10",
    concept: "Purchase",
    signedAmount: -10,
    currency: "USD" as const,
    categoryId: category!.id,
    trm: 4000,
    amountInBase: 10,
    amountInSecondary: 40000,
    secondaryCurrency: "COP" as const,
  };
  return { user, accountId, categoryId: category!.id, row };
}
async function preview(
  context: Awaited<ReturnType<typeof setup>>,
  rows: FinanceStatementRow[] = [context.row],
) {
  const response = await request(context.user, "/statements/preview", {
    accountId: context.accountId,
    fileName: "monthly.csv",
    periodStart: "2026-08-01",
    periodEnd: "2026-08-31",
    openingBalance: 100,
    closingBalance: 100 + rows.reduce((sum, row) => sum + row.signedAmount, 0),
    rows,
  });
  expect(response.status).toBe(201);
  return (await response.json()) as {
    id: string;
    previewRows: FinancePreparedStatementRow[];
    duplicateCount: number;
    createdCount: number;
  };
}
async function manual(
  context: Awaited<ReturnType<typeof setup>>,
  concept = "Purchase",
  overrides: Partial<typeof financeSchema.transactions.$inferInsert> = {},
) {
  const now = new Date().toISOString();
  const [tx] = await db
    .insert(financeSchema.transactions)
    .values({
      userId: context.user,
      accountId: context.accountId,
      date: context.row.date,
      type: "expense",
      concept,
      categoryId: context.categoryId,
      amount: 10,
      currency: "USD",
      trm: 4000,
      amountInBase: 10,
      amountInSecondary: 40000,
      secondaryCurrency: "COP",
      flowDirection: "outflow",
      attachments: ["/receipt.pdf"],
      createdAt: now,
      updatedAt: now,
      ...overrides,
    })
    .returning();
  return tx!;
}
const transactions = (user: string) =>
  db.query.transactions.findMany({
    where: (tx, { eq }) => eq(tx.userId, user),
  });

describe("monthly statement overlap", () => {
  it("links a manually recorded exact match without replacing its receipt or adding an expense", async () => {
    const c = await setup();
    const old = await manual(c);
    const p = await preview(c);
    expect(p.previewRows[0]!.matchedTransactionId).toBe(old.id);
    expect(
      (await request(c.user, `/statements/${p.id}/commit`, {})).status,
    ).toBe(200);
    const rows = await transactions(c.user);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: old.id,
      statementImportId: p.id,
      attachments: ["/receipt.pdf"],
      concept: "Purchase",
      reconciliationStatus: "reconciled",
    });
  });
  it("matches one manual purchase and imports a distinct repeated purchase", async () => {
    const c = await setup();
    await manual(c);
    const p = await preview(c, [c.row, { ...c.row, rowId: "2" }]);
    expect(
      (await request(c.user, `/statements/${p.id}/commit`, {})).status,
    ).toBe(200);
    expect(await transactions(c.user)).toHaveLength(2);
  });
  it("recognizes a previously imported reference when a later export changes its description", async () => {
    const c = await setup();
    const p = await preview(c, [
      { ...c.row, externalReference: "bank-reference" },
    ]);
    await request(c.user, `/statements/${p.id}/commit`, {});
    const next = await preview(c, [
      {
        ...c.row,
        concept: "Updated bank label",
        externalReference: "bank-reference",
      },
    ]);
    expect(next.previewRows[0]!.matchedTransactionId).not.toBeNull();
    expect(
      (await request(c.user, `/statements/${next.id}/commit`, {})).status,
    ).toBe(200);
    expect(await transactions(c.user)).toHaveLength(1);
  });
  it("requires review for amount/date coincidences with different descriptions", async () => {
    const c = await setup();
    const old = await manual(c, "Restaurant");
    const p = await preview(c);
    expect(p.previewRows[0]!.matchedTransactionId).toBeNull();
    expect(p.previewRows[0]!.matchCandidates?.[0]?.id).toBe(old.id);
    expect(
      (await request(c.user, `/statements/${p.id}/commit`, {})).status,
    ).toBe(409);
    expect(
      (
        await request(c.user, `/statements/${p.id}/commit`, {
          decisions: [{ rowId: "1", action: "match", transactionId: old.id }],
        })
      ).status,
    ).toBe(200);
    expect(await transactions(c.user)).toHaveLength(1);
  });
  it("allows real repeated purchases and reimporting the same statement adds none", async () => {
    const c = await setup();
    const rows = [c.row, { ...c.row, rowId: "2" }];
    const first = await preview(c, rows);
    expect(first.previewRows[0]!.fingerprint).not.toBe(
      first.previewRows[1]!.fingerprint,
    );
    expect(
      (await request(c.user, `/statements/${first.id}/commit`, {})).status,
    ).toBe(200);
    const second = await preview(c, rows);
    expect(second.duplicateCount).toBe(2);
    expect(
      (await request(c.user, `/statements/${second.id}/commit`, {})).status,
    ).toBe(200);
    expect(await transactions(c.user)).toHaveLength(2);
  });
  it("skips repeated bank references within the same statement", async () => {
    const c = await setup();
    const p = await preview(c, [
      { ...c.row, externalReference: "bank-1" },
      { ...c.row, rowId: "2", externalReference: "bank-1" },
    ]);
    expect(p.duplicateCount).toBe(1);
    await request(c.user, `/statements/${p.id}/commit`, {});
    expect(await transactions(c.user)).toHaveLength(1);
  });
  it("revalidates duplicates created by an overlapping preview and makes commit repeat-safe", async () => {
    const c = await setup();
    const one = await preview(c);
    const two = await preview(c);
    await Promise.all([
      request(c.user, `/statements/${one.id}/commit`, {}),
      request(c.user, `/statements/${two.id}/commit`, {}),
    ]);
    expect(await transactions(c.user)).toHaveLength(1);
    expect(
      (await request(c.user, `/statements/${one.id}/commit`, {})).status,
    ).toBe(200);
    expect(
      (await request(c.user, `/statements/${two.id}/commit`, {})).status,
    ).toBe(200);
    expect(await transactions(c.user)).toHaveLength(1);
  });
  it("rejects a new manual match inserted after preview instead of duplicating it", async () => {
    const c = await setup();
    const p = await preview(c);
    await manual(c);
    expect(
      (await request(c.user, `/statements/${p.id}/commit`, {})).status,
    ).toBe(409);
    expect(await transactions(c.user)).toHaveLength(1);
  });
  it("rejects a changed match and leaves the whole import as draft", async () => {
    const c = await setup();
    const old = await manual(c);
    const p = await preview(c);
    await db
      .update(financeSchema.transactions)
      .set({ amount: 20 })
      .where(eq(financeSchema.transactions.id, old.id));
    expect(
      (await request(c.user, `/statements/${p.id}/commit`, {})).status,
    ).toBe(409);
    const saved = await request(
      c.user,
      `/statements/${p.id}`,
      undefined,
      "GET",
    );
    expect(((await saved.json()) as { status: string }).status).toBe("draft");
    expect(await transactions(c.user)).toHaveLength(1);
  });
  it("never matches or imports another owner's transactions", async () => {
    const c = await setup();
    const other = await setup();
    const old = await manual(other);
    const p = await preview(c);
    expect(p.previewRows[0]!.matchCandidates).toEqual([]);
    expect(
      (await request(other.user, `/statements/${p.id}/commit`, {})).status,
    ).toBe(404);
    expect(
      (
        await request(c.user, `/statements/${p.id}/commit`, {
          decisions: [{ rowId: "1", action: "match", transactionId: old.id }],
        })
      ).status,
    ).toBe(409);
    expect(await transactions(c.user)).toHaveLength(0);
  });
  it("does not match the same movement to two statement rows", async () => {
    const c = await setup();
    const old = await manual(c);
    const p = await preview(c, [c.row, { ...c.row, rowId: "2" }]);
    const decisions = ["1", "2"].map((rowId) => ({
      rowId,
      action: "match",
      transactionId: old.id,
    }));
    expect(
      (await request(c.user, `/statements/${p.id}/commit`, { decisions }))
        .status,
    ).toBe(409);
    expect(await transactions(c.user)).toHaveLength(1);
  });
  it("imports a full monthly batch without exceeding SQLite's variable limit", async () => {
    const c = await setup();
    const rows = Array.from({ length: 250 }, (_, index) => ({
      ...c.row,
      rowId: String(index + 1),
      concept: `Purchase ${index}`,
    }));
    const p = await preview(c, rows);
    expect(
      (await request(c.user, `/statements/${p.id}/commit`, {})).status,
    ).toBe(200);
    expect(await transactions(c.user)).toHaveLength(250);
  });
});

describe("confirmed account balance", () => {
  it("applies new same-day manual movements but not historical imports after a current balance adjustment", async () => {
    const c = await setup();
    await manual(c, "Already included");
    expect(
      (
        await request(
          c.user,
          `/accounts/${c.accountId}/balance`,
          { balanceCents: 25000, asOfDate: c.row.date, mode: "current" },
          "PUT",
        )
      ).status,
    ).toBe(200);
    const later = await manual(c, "New purchase");
    const getBalance = async () =>
      (
        (await (
          await request(c.user, "/accounts", undefined, "GET")
        ).json()) as Array<{ currentBalance: number }>
      )[0]!.currentBalance;
    expect(await getBalance()).toBe(240);
    const p = await preview(c, [
      { ...c.row, concept: "New purchase" },
      {
        ...c.row,
        rowId: "2",
        concept: "Earlier statement purchase",
        signedAmount: -25,
        amountInBase: 25,
        amountInSecondary: 100000,
      },
    ]);
    expect(
      (
        await request(c.user, `/statements/${p.id}/commit`, {
          decisions: [
            { rowId: "1", action: "match", transactionId: later.id },
            { rowId: "2", action: "import" },
          ],
        })
      ).status,
    ).toBe(200);
    expect(await getBalance()).toBe(240);
    expect(
      (await request(c.user, `/statements/${p.id}/commit`, {})).status,
    ).toBe(200);
    expect(await getBalance()).toBe(240);
    await manual(c, "Another new purchase");
    expect(await getBalance()).toBe(230);
  });
  it("sets a closing balance and ignores later historical imports but applies future movements", async () => {
    const c = await setup();
    expect(
      (
        await request(
          c.user,
          `/accounts/${c.accountId}/balance`,
          { balanceCents: 25000, asOfDate: "2026-08-31" },
          "PUT",
        )
      ).status,
    ).toBe(200);
    const p = await preview(c);
    await request(c.user, `/statements/${p.id}/commit`, {});
    await manual(c, "September purchase", { date: "2026-09-01" });
    const response = await request(c.user, "/accounts", undefined, "GET");
    expect(
      ((await response.json()) as Array<{ currentBalance: number }>)[0]!
        .currentBalance,
    ).toBe(240);
  });
  it("uses the bank booking date when a match crosses the confirmed balance date", async () => {
    const c = await setup();
    c.row.date = "2026-08-11";
    const old = await manual(c, "Purchase", {
      date: "2026-08-10",
      accountId: null,
    });
    await request(
      c.user,
      `/accounts/${c.accountId}/balance`,
      { balanceCents: 25000, asOfDate: "2026-08-10" },
      "PUT",
    );
    const p = await preview(c);
    expect(
      (
        await request(c.user, `/statements/${p.id}/commit`, {
          decisions: [{ rowId: "1", action: "match", transactionId: old.id }],
        })
      ).status,
    ).toBe(200);
    const response = await request(c.user, "/accounts", undefined, "GET");
    expect(
      ((await response.json()) as Array<{ currentBalance: number }>)[0]!
        .currentBalance,
    ).toBe(240);
  });
  it("validates cents/date, blocks other owners and protects a confirmed balance currency", async () => {
    const c = await setup();
    expect(
      (
        await request(
          c.user,
          `/accounts/${c.accountId}/balance`,
          { balanceCents: 1.5, asOfDate: "2026-08-31" },
          "PUT",
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await request(
          c.user,
          `/accounts/${c.accountId}/balance`,
          { balanceCents: 100, asOfDate: "2026-02-30" },
          "PUT",
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await request(
          "other-owner",
          `/accounts/${c.accountId}/balance`,
          { balanceCents: 100, asOfDate: "2026-08-31" },
          "PUT",
        )
      ).status,
    ).toBe(404);
    await request(
      c.user,
      `/accounts/${c.accountId}/balance`,
      { balanceCents: 100, asOfDate: "2026-08-31" },
      "PUT",
    );
    expect(
      (
        await request(
          c.user,
          `/accounts/${c.accountId}`,
          { currency: "COP" },
          "PUT",
        )
      ).status,
    ).toBe(409);
  });
});
