import { env } from "cloudflare:test";
import { describe, expect, it, vi } from "vitest";
import { Hono } from "hono";
import type { Context, Next } from "hono";
import { eq } from "drizzle-orm";
import { financeSchema, getFinanceDb } from "../../db/finance-db";

vi.mock("../../middleware/auth", () => ({
  requireAuth: (
    c: Context<{ Bindings: Env; Variables: { userId: string } }>,
    next: Next,
  ) => {
    c.set("userId", c.req.header("x-test-user") ?? "user_test");
    return next();
  },
}));

import contactsRoute from "./contacts";
import splitsRoute from "./splits";

const app = new Hono<{ Bindings: Env }>();
app.route("/contacts", contactsRoute);
app.route("/splits", splitsRoute);

function request(path: string, init: RequestInit = {}, user = "user_test") {
  return app.request(
    path,
    {
      ...init,
      headers: {
        "Content-Type": "application/json",
        "x-test-user": user,
        ...init.headers,
      },
    },
    env,
  );
}

async function seedExpenseCategory(user = "user_test") {
  const db = getFinanceDb(env.DB);
  const existing = await db
    .select()
    .from(financeSchema.categories)
    .where(eq(financeSchema.categories.userId, user))
    .limit(1);
  if (existing[0]) return existing[0].id;

  const row = await db
    .insert(financeSchema.categories)
    .values({
      userId: user,
      name: "Comida",
      color: "#22c55e",
      icon: "utensils",
      type: "expense",
      isSystem: false,
    })
    .returning();
  return row[0]!.id;
}

async function seedIncomeCategory(user = "user_test") {
  const db = getFinanceDb(env.DB);

  const income = await db
    .select()
    .from(financeSchema.categories)
    .where(eq(financeSchema.categories.userId, user));

  const found = income.find((c) => c.type === "income");
  if (found) return found.id;

  const row = await db
    .insert(financeSchema.categories)
    .values({
      userId: user,
      name: "Reembolsos",
      color: "#3b82f6",
      icon: "wallet",
      type: "income",
      isSystem: false,
    })
    .returning();
  return row[0]!.id;
}

describe("finance splits", () => {
  it("creates a split with expense for my share and pending contact shares", async () => {
    await seedExpenseCategory();
    await seedIncomeCategory();

    const contactRes = await request("/contacts", {
      method: "POST",
      body: JSON.stringify({ name: "María" }),
    });
    expect(contactRes.status).toBe(201);
    const contact = (await contactRes.json()) as { id: number };

    const splitRes = await request("/splits", {
      method: "POST",
      body: JSON.stringify({
        title: "Cena",
        date: "2026-06-19",
        totalAmount: 300,
        myShare: 100,
        currency: "USD",
        trm: 1,
        amountInBase: 300,
        amountInSecondary: 300,
        categoryId: await seedExpenseCategory(),
        shares: [{ contactId: contact.id, amount: 200 }],
      }),
    });
    expect(splitRes.status).toBe(201);
    const split = (await splitRes.json()) as {
      myShare: number;
      expenseTransactionId: number;
      shares: { amount: number; settledAt: string | null }[];
    };
    expect(split.myShare).toBe(100);
    expect(split.expenseTransactionId).toBeTypeOf("number");
    expect(split.shares).toHaveLength(1);
    expect(split.shares[0]!.amount).toBe(200);
    expect(split.shares[0]!.settledAt).toBeNull();

    const db = getFinanceDb(env.DB);
    const tx = await db
      .select()
      .from(financeSchema.transactions)
      .where(eq(financeSchema.transactions.id, split.expenseTransactionId));
    expect(tx[0]!.amount).toBe(100);
    expect(tx[0]!.type).toBe("expense");
  });

  it("rejects split when shares do not add up to total", async () => {
    const categoryId = await seedExpenseCategory();
    const contactRes = await request("/contacts", {
      method: "POST",
      body: JSON.stringify({ name: "Juan" }),
    });
    const contact = (await contactRes.json()) as { id: number };

    const res = await request("/splits", {
      method: "POST",
      body: JSON.stringify({
        title: "Mal reparto",
        date: "2026-06-19",
        totalAmount: 300,
        myShare: 100,
        currency: "USD",
        trm: 1,
        amountInBase: 300,
        amountInSecondary: 300,
        categoryId,
        shares: [{ contactId: contact.id, amount: 50 }],
      }),
    });
    expect(res.status).toBe(400);
  });

  it("settles a share with an income transaction", async () => {
    await seedExpenseCategory();
    await seedIncomeCategory();

    const contactRes = await request("/contacts", {
      method: "POST",
      body: JSON.stringify({ name: "Ana" }),
    });
    const contact = (await contactRes.json()) as { id: number };
    const categoryId = await seedExpenseCategory();

    const splitRes = await request("/splits", {
      method: "POST",
      body: JSON.stringify({
        title: "Arriendo",
        date: "2026-06-01",
        totalAmount: 200,
        myShare: 100,
        currency: "USD",
        trm: 1,
        amountInBase: 200,
        amountInSecondary: 200,
        categoryId,
        shares: [{ contactId: contact.id, amount: 100 }],
      }),
    });
    const split = (await splitRes.json()) as {
      id: number;
      shares: { id: number }[];
    };

    const settleRes = await request(
      `/splits/${split.id}/shares/${split.shares[0]!.id}/settle`,
      { method: "POST" },
    );
    expect(settleRes.status).toBe(200);
    const body = (await settleRes.json()) as {
      share: { settledAt: string | null; incomeTransactionId: number };
      incomeTransaction: { type: string; amount: number };
    };
    expect(body.share.settledAt).not.toBeNull();
    expect(body.incomeTransaction.type).toBe("income");
    expect(body.incomeTransaction.amount).toBe(100);

    const balanceRes = await request("/contacts/balances");
    const balances = (await balanceRes.json()) as { pendingAmount: number }[];
    expect(balances).toHaveLength(0);
  });
});
