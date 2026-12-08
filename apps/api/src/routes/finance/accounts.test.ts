import { env } from "cloudflare:test";
import { describe, expect, it, vi } from "vitest";
import { Hono } from "hono";
import type { Context, Next } from "hono";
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

import accountsRoute from "./accounts";

const app = new Hono<{ Bindings: Env }>();
app.route("/accounts", accountsRoute);

function request(path: string, init: RequestInit, user: string) {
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

async function createAccount(
  user: string,
  id: string,
  currency: "COP" | "USD" = "COP",
) {
  const response = await request(
    "/accounts",
    {
      method: "POST",
      body: JSON.stringify({
        id,
        name: id,
        currency,
        openingBalance: 100_000,
        openingBalanceDate: "2026-08-30",
      }),
    },
    user,
  );
  expect(response.status).toBe(201);
}

describe("finance accounts", () => {
  it("uses accountAmount for a cross-currency movement and protects its currency", async () => {
    const user = "account_cross_currency";
    const accountId = "nu-cross-currency";
    await createAccount(user, accountId);

    const db = getFinanceDb(env.DB);
    const [category] = await db
      .insert(financeSchema.categories)
      .values({
        userId: user,
        name: "Software",
        color: "#000000",
        icon: "wallet",
        type: "expense",
        isSystem: false,
      })
      .returning();

    const now = new Date().toISOString();
    await db.insert(financeSchema.transactions).values({
      userId: user,
      date: "2026-08-30",
      type: "expense",
      concept: "USD purchase from COP account",
      categoryId: category!.id,
      amount: 10,
      currency: "USD",
      trm: 4_000,
      amountInBase: 10,
      amountInSecondary: 40_000,
      secondaryCurrency: "COP",
      accountId,
      accountAmount: 39_850,
      flowDirection: "outflow",
      createdAt: now,
      updatedAt: now,
    });

    const listResponse = await request("/accounts", { method: "GET" }, user);
    expect(listResponse.status).toBe(200);
    const accounts = (await listResponse.json()) as Array<{
      id: string;
      currentBalance: number;
    }>;
    expect(
      accounts.find((account) => account.id === accountId)?.currentBalance,
    ).toBe(60_150);

    const currencyResponse = await request(
      `/accounts/${accountId}`,
      { method: "PUT", body: JSON.stringify({ currency: "USD" }) },
      user,
    );
    expect(currencyResponse.status).toBe(409);
  });

  it("allows changing currency before an account has movements", async () => {
    const user = "account_without_movements";
    const accountId = "new-account";
    await createAccount(user, accountId);

    const response = await request(
      `/accounts/${accountId}`,
      { method: "PUT", body: JSON.stringify({ currency: "USD" }) },
      user,
    );
    expect(response.status).toBe(200);
    const updated = (await response.json()) as { currency: string };
    expect(updated.currency).toBe("USD");
  });
});
