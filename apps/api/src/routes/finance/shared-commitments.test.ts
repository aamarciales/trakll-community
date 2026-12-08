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

vi.mock("../../lib/finance/user-email", () => ({
  resolveUserEmail: async (
    _env: Env,
    userId: string,
    devEmail?: string | null,
  ) => {
    if (devEmail) return devEmail.toLowerCase();
    if (userId === "user_a") return "a@test.com";
    if (userId === "user_b") return "b@test.com";
    return `${userId}@test.com`;
  },
  resolveUserIdByEmail: async (_env: Env, email: string) => {
    const normalized = email.toLowerCase();
    if (normalized === "a@test.com") return "user_a";
    if (normalized === "b@test.com") return "user_b";
    return null;
  },
  resolveUserDisplayName: async (_env: Env, userId: string) => userId,
}));

import connectionsRoute from "./connections";
import sharedCommitmentsRoute from "./shared-commitments";
import transactionsRoute from "./transactions";

const app = new Hono<{ Bindings: Env }>();
app.route("/connections", connectionsRoute);
app.route("/shared-commitments", sharedCommitmentsRoute);
app.route("/transactions", transactionsRoute);

function request(
  path: string,
  init: RequestInit = {},
  user = "user_a",
  email?: string,
) {
  return app.request(
    path,
    {
      ...init,
      headers: {
        "Content-Type": "application/json",
        "x-test-user": user,
        ...(email ? { "x-dev-email": email } : {}),
        ...init.headers,
      },
    },
    env,
  );
}

async function seedExpenseCategory(user: string) {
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
      name: "Gastos",
      color: "#22c55e",
      icon: "wallet",
      type: "expense",
      isSystem: false,
    })
    .returning();
  return row[0]!.id;
}

async function connectUsers() {
  const inviteRes = await request(
    "/connections",
    {
      method: "POST",
      body: JSON.stringify({ email: "b@test.com" }),
    },
    "user_a",
    "a@test.com",
  );
  expect(inviteRes.status).toBe(201);
  const invite = (await inviteRes.json()) as { id: number };

  const acceptRes = await request(
    `/connections/${invite.id}/accept`,
    { method: "POST" },
    "user_b",
    "b@test.com",
  );
  expect(acceptRes.status).toBe(200);
}

describe("finance connections and shared commitments", () => {
  it("invites, accepts, and lists a connection", async () => {
    await connectUsers();

    const listRes = await request("/connections", {}, "user_a", "a@test.com");
    expect(listRes.status).toBe(200);
    const list = (await listRes.json()) as { status: string }[];
    expect(list.some((c) => c.status === "accepted")).toBe(true);
  });

  it("rejects invite when email has no trakll account", async () => {
    const res = await request(
      "/connections",
      {
        method: "POST",
        body: JSON.stringify({ email: "unknown@test.com" }),
      },
      "user_a",
      "a@test.com",
    );
    expect(res.status).toBe(404);
  });

  it("creates a shared commitment and records contribution as expense", async () => {
    await connectUsers();
    const categoryId = await seedExpenseCategory("user_a");
    await seedExpenseCategory("user_b");

    const createRes = await request(
      "/shared-commitments",
      {
        method: "POST",
        body: JSON.stringify({
          title: "Arriendo marzo",
          totalAmount: 1000,
          currency: "USD",
          amountInBase: 1000,
          amountInSecondary: 0,
          members: [
            { userId: "user_a", shareAmount: 500 },
            { userId: "user_b", shareAmount: 500 },
          ],
        }),
      },
      "user_a",
      "a@test.com",
    );
    expect(createRes.status).toBe(201);
    const commitment = (await createRes.json()) as { id: number };

    const contributeRes = await request(
      `/shared-commitments/${commitment.id}/contribute`,
      {
        method: "POST",
        body: JSON.stringify({ categoryId }),
      },
      "user_a",
      "a@test.com",
    );
    expect(contributeRes.status).toBe(200);

    const db = getFinanceDb(env.DB);
    const txs = await db
      .select()
      .from(financeSchema.transactions)
      .where(eq(financeSchema.transactions.userId, "user_a"));
    expect(txs.some((tx) => tx.concept === "Arriendo marzo")).toBe(true);
  });

  it("reverts contribution to pending when the expense transaction is deleted", async () => {
    await connectUsers();
    const categoryId = await seedExpenseCategory("user_a");
    await seedExpenseCategory("user_b");

    const createRes = await request(
      "/shared-commitments",
      {
        method: "POST",
        body: JSON.stringify({
          title: "Arriendo abril",
          totalAmount: 1000,
          currency: "USD",
          amountInBase: 1000,
          amountInSecondary: 0,
          members: [
            { userId: "user_a", shareAmount: 500 },
            { userId: "user_b", shareAmount: 500 },
          ],
        }),
      },
      "user_a",
      "a@test.com",
    );
    expect(createRes.status).toBe(201);
    const commitment = (await createRes.json()) as { id: number };

    const contributeRes = await request(
      `/shared-commitments/${commitment.id}/contribute`,
      {
        method: "POST",
        body: JSON.stringify({ categoryId }),
      },
      "user_a",
      "a@test.com",
    );
    expect(contributeRes.status).toBe(200);
    const contributed = (await contributeRes.json()) as {
      expenseTransaction: { id: number };
    };

    const deleteRes = await request(
      `/transactions/${contributed.expenseTransaction.id}`,
      { method: "DELETE" },
      "user_a",
      "a@test.com",
    );
    expect(deleteRes.status).toBe(200);

    const listRes = await request(
      "/shared-commitments",
      {},
      "user_a",
      "a@test.com",
    );
    expect(listRes.status).toBe(200);
    const list = (await listRes.json()) as {
      id: number;
      members: { userId: string; contributedAt: string | null }[];
    }[];
    const updated = list.find((row) => row.id === commitment.id);
    const self = updated?.members.find((m) => m.userId === "user_a");
    expect(self?.contributedAt).toBeNull();
  });

  it("rejects commitment when members are not connected", async () => {
    const createRes = await request(
      "/shared-commitments",
      {
        method: "POST",
        body: JSON.stringify({
          title: "Sin conexión",
          totalAmount: 100,
          currency: "USD",
          amountInBase: 100,
          amountInSecondary: 0,
          members: [
            { userId: "user_a", shareAmount: 50 },
            { userId: "user_c", shareAmount: 50 },
          ],
        }),
      },
      "user_a",
      "a@test.com",
    );
    expect(createRes.status).toBe(403);
  });
});
