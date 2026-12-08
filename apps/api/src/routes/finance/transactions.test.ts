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

import transactionsRoute from "./transactions";
import invoicesRoute from "./invoices";

const app = new Hono<{ Bindings: Env }>();
app.route("/transactions", transactionsRoute);
app.route("/invoices", invoicesRoute);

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

async function seedIncomeCategory(user = "user_test") {
  const db = getFinanceDb(env.DB);
  const [category] = await db
    .insert(financeSchema.categories)
    .values({
      userId: user,
      name: "Salary",
      color: "#22c55e",
      icon: "wallet",
      type: "income",
      isSystem: false,
    })
    .returning();
  return category!;
}

async function seedAccount(
  user: string,
  id: string,
  archivedAt: string | null = null,
) {
  const db = getFinanceDb(env.DB);
  const now = new Date().toISOString();
  await db.insert(financeSchema.accounts).values({
    id,
    userId: user,
    name: id,
    currency: "USD",
    openingBalance: 0,
    openingBalanceDate: "2026-06-12",
    archivedAt,
    createdAt: now,
    updatedAt: now,
  });
}

function validIncomeBody(categoryId: number) {
  return {
    date: "2026-06-12",
    type: "income",
    concept: "Client payment",
    categoryId,
    amount: 100,
    currency: "USD",
    trm: 1,
    amountInBase: 100,
    amountInSecondary: 400000,
  };
}

async function createIncomeForAccount(
  user: string,
  accountId: string,
  accountAmount: number,
) {
  const category = await seedIncomeCategory(user);
  const response = await request(
    "/transactions",
    {
      method: "POST",
      body: JSON.stringify({
        ...validIncomeBody(category.id),
        accountId,
        accountAmount,
      }),
    },
    user,
  );
  expect(response.status).toBe(200);
  return (await response.json()) as {
    id: number;
    accountId: string | null;
    accountAmount: number | null;
  };
}

describe("finance transactions", () => {
  it("rejects POST with string amount", async () => {
    const category = await seedIncomeCategory();
    const res = await request("/transactions", {
      method: "POST",
      body: JSON.stringify({
        ...validIncomeBody(category.id),
        amount: "100",
      }),
    });
    expect(res.status).toBe(400);
  });

  it("persists a valid income POST", async () => {
    const category = await seedIncomeCategory();
    const res = await request("/transactions", {
      method: "POST",
      body: JSON.stringify(validIncomeBody(category.id)),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { id: number; concept: string };
    expect(body.concept).toBe("Client payment");

    const db = getFinanceDb(env.DB);
    const row = await db.query.transactions.findFirst({
      where: (t, { eq }) => eq(t.id, body.id),
    });
    expect(row?.amount).toBe(100);
    expect(row?.type).toBe("income");
  });

  it("persists the movement amount in the linked account currency", async () => {
    const user = "user_account_amount";
    const db = getFinanceDb(env.DB);
    const category = await seedIncomeCategory(user);
    const now = new Date().toISOString();
    await db.insert(financeSchema.accounts).values({
      id: "nu-account-amount",
      userId: user,
      name: "Nu",
      currency: "COP",
      openingBalance: 0,
      openingBalanceDate: "2026-06-12",
      createdAt: now,
      updatedAt: now,
    });

    const res = await request(
      "/transactions",
      {
        method: "POST",
        body: JSON.stringify({
          ...validIncomeBody(category.id),
          accountId: "nu-account-amount",
          accountAmount: 398_500,
        }),
      },
      user,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { id: number };
    const row = await db.query.transactions.findFirst({
      where: (transaction, { eq }) => eq(transaction.id, body.id),
    });
    expect(row?.accountAmount).toBe(398_500);
  });

  it("clears accountAmount when changing accounts without a replacement amount", async () => {
    const user = "user_change_account_clears_amount";
    const originalAccountId = "original-account-with-amount";
    const replacementAccountId = "replacement-account-without-amount";
    await seedAccount(user, originalAccountId);
    await seedAccount(user, replacementAccountId);
    const created = await createIncomeForAccount(user, originalAccountId, 125);

    const response = await request(
      `/transactions/${created.id}`,
      {
        method: "PUT",
        body: JSON.stringify({ accountId: replacementAccountId }),
      },
      user,
    );

    expect(response.status).toBe(200);
    const updated = (await response.json()) as {
      accountId: string | null;
      accountAmount: number | null;
    };
    expect(updated.accountId).toBe(replacementAccountId);
    expect(updated.accountAmount).toBeNull();
  });

  it("forces accountAmount to null when detaching an account", async () => {
    const user = "user_detach_clears_amount";
    const accountId = "account-detached-with-explicit-amount";
    await seedAccount(user, accountId);
    const created = await createIncomeForAccount(user, accountId, 125);

    const response = await request(
      `/transactions/${created.id}`,
      {
        method: "PUT",
        body: JSON.stringify({ accountId: null, accountAmount: 999 }),
      },
      user,
    );

    expect(response.status).toBe(200);
    const updated = (await response.json()) as {
      accountId: string | null;
      accountAmount: number | null;
    };
    expect(updated.accountId).toBeNull();
    expect(updated.accountAmount).toBeNull();
  });

  it("preserves accountAmount when accountId is omitted or unchanged", async () => {
    const user = "user_keep_account_amount";
    const accountId = "unchanged-account-with-amount";
    await seedAccount(user, accountId);
    const created = await createIncomeForAccount(user, accountId, 125);

    const omittedResponse = await request(
      `/transactions/${created.id}`,
      {
        method: "PUT",
        body: JSON.stringify({ notes: "Account omitted" }),
      },
      user,
    );
    expect(omittedResponse.status).toBe(200);
    const afterOmitted = (await omittedResponse.json()) as {
      accountAmount: number | null;
    };
    expect(afterOmitted.accountAmount).toBe(125);

    const unchangedResponse = await request(
      `/transactions/${created.id}`,
      {
        method: "PUT",
        body: JSON.stringify({ accountId, notes: "Account unchanged" }),
      },
      user,
    );
    expect(unchangedResponse.status).toBe(200);
    const afterUnchanged = (await unchangedResponse.json()) as {
      accountAmount: number | null;
    };
    expect(afterUnchanged.accountAmount).toBe(125);
  });

  it("rejects PUT with invalid type", async () => {
    const category = await seedIncomeCategory();
    const created = await request("/transactions", {
      method: "POST",
      body: JSON.stringify(validIncomeBody(category.id)),
    });
    const { id } = (await created.json()) as { id: number };

    const res = await request(`/transactions/${id}`, {
      method: "PUT",
      body: JSON.stringify({ type: "not-a-type" }),
    });
    expect(res.status).toBe(400);
  });

  it("rejects an empty accountId", async () => {
    const category = await seedIncomeCategory("user_empty_account_id");
    const created = await request(
      "/transactions",
      {
        method: "POST",
        body: JSON.stringify(validIncomeBody(category.id)),
      },
      "user_empty_account_id",
    );
    expect(created.status).toBe(200);
    const { id } = (await created.json()) as { id: number };

    const response = await request(
      `/transactions/${id}`,
      { method: "PUT", body: JSON.stringify({ accountId: "" }) },
      "user_empty_account_id",
    );

    expect(response.status).toBe(400);
  });

  it("allows an existing transaction to keep its archived account", async () => {
    const user = "user_keep_archived_account";
    const accountId = "archived-account-kept";
    const category = await seedIncomeCategory(user);
    await seedAccount(user, accountId);

    const created = await request(
      "/transactions",
      {
        method: "POST",
        body: JSON.stringify({
          ...validIncomeBody(category.id),
          accountId,
        }),
      },
      user,
    );
    expect(created.status).toBe(200);
    const { id } = (await created.json()) as { id: number };

    const db = getFinanceDb(env.DB);
    await db
      .update(financeSchema.accounts)
      .set({ archivedAt: new Date().toISOString() })
      .where(eq(financeSchema.accounts.id, accountId));

    const response = await request(
      `/transactions/${id}`,
      {
        method: "PUT",
        body: JSON.stringify({ accountId, notes: "Edited after archive" }),
      },
      user,
    );

    expect(response.status).toBe(200);
    const updated = (await response.json()) as {
      accountId: string | null;
      notes: string | null;
    };
    expect(updated.accountId).toBe(accountId);
    expect(updated.notes).toBe("Edited after archive");
  });

  it("rejects switching a transaction to another archived account", async () => {
    const user = "user_reject_archived_account";
    const currentAccountId = "active-current-account";
    const archivedAccountId = "archived-different-account";
    const category = await seedIncomeCategory(user);
    await seedAccount(user, currentAccountId);
    await seedAccount(user, archivedAccountId, new Date().toISOString());

    const created = await request(
      "/transactions",
      {
        method: "POST",
        body: JSON.stringify({
          ...validIncomeBody(category.id),
          accountId: currentAccountId,
        }),
      },
      user,
    );
    expect(created.status).toBe(200);
    const { id } = (await created.json()) as { id: number };

    const response = await request(
      `/transactions/${id}`,
      {
        method: "PUT",
        body: JSON.stringify({ accountId: archivedAccountId }),
      },
      user,
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Account not found" });
  });

  it("rejects switching a transaction to another user's account", async () => {
    const user = "user_reject_foreign_account";
    const currentAccountId = "owned-current-account";
    const foreignAccountId = "foreign-account";
    const category = await seedIncomeCategory(user);
    await seedAccount(user, currentAccountId);
    await seedAccount("different_owner", foreignAccountId);

    const created = await request(
      "/transactions",
      {
        method: "POST",
        body: JSON.stringify({
          ...validIncomeBody(category.id),
          accountId: currentAccountId,
        }),
      },
      user,
    );
    expect(created.status).toBe(200);
    const { id } = (await created.json()) as { id: number };

    const response = await request(
      `/transactions/${id}`,
      {
        method: "PUT",
        body: JSON.stringify({ accountId: foreignAccountId }),
      },
      user,
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Account not found" });
  });

  it("allows detaching an archived account with explicit null", async () => {
    const user = "user_detach_archived_account";
    const accountId = "archived-account-detached";
    const category = await seedIncomeCategory(user);
    await seedAccount(user, accountId);

    const created = await request(
      "/transactions",
      {
        method: "POST",
        body: JSON.stringify({
          ...validIncomeBody(category.id),
          accountId,
        }),
      },
      user,
    );
    expect(created.status).toBe(200);
    const { id } = (await created.json()) as { id: number };

    const db = getFinanceDb(env.DB);
    await db
      .update(financeSchema.accounts)
      .set({ archivedAt: new Date().toISOString() })
      .where(eq(financeSchema.accounts.id, accountId));

    const response = await request(
      `/transactions/${id}`,
      {
        method: "PUT",
        body: JSON.stringify({ accountId: null }),
      },
      user,
    );

    expect(response.status).toBe(200);
    const updated = (await response.json()) as { accountId: string | null };
    expect(updated.accountId).toBeNull();
  });

  it("removes orphan commitment when income becomes expense", async () => {
    const db = getFinanceDb(env.DB);
    const category = await seedIncomeCategory();
    const created = await request("/transactions", {
      method: "POST",
      body: JSON.stringify(validIncomeBody(category.id)),
    });
    const { id } = (await created.json()) as { id: number };

    await db.insert(financeSchema.titheCommitments).values({
      userId: "user_test",
      incomeTransactionId: id,
      date: "2026-06-12",
      incomeAmount: 100,
      incomeCurrency: "USD",
      incomeTrm: 1,
      incomeAmountBase: 100,
      tithePercent: 10,
      offeringPercent: 10,
      titheAmount: 10,
      offeringAmount: 10,
      totalAmount: 20,
      status: "pending",
      createdAt: new Date().toISOString(),
    });

    const res = await request(`/transactions/${id}`, {
      method: "PUT",
      body: JSON.stringify({ type: "expense" }),
    });
    expect(res.status).toBe(200);

    const commitments = await db.query.titheCommitments.findMany({
      where: (tc, { eq }) => eq(tc.incomeTransactionId, id),
    });
    expect(commitments).toHaveLength(0);
  });

  it("blocks income to expense when commitment has payments", async () => {
    const db = getFinanceDb(env.DB);
    const category = await seedIncomeCategory();
    const created = await request("/transactions", {
      method: "POST",
      body: JSON.stringify(validIncomeBody(category.id)),
    });
    const { id } = (await created.json()) as { id: number };

    const [commitment] = await db
      .insert(financeSchema.titheCommitments)
      .values({
        userId: "user_test",
        incomeTransactionId: id,
        date: "2026-06-12",
        incomeAmount: 100,
        incomeCurrency: "USD",
        incomeTrm: 1,
        incomeAmountBase: 100,
        tithePercent: 10,
        offeringPercent: 10,
        titheAmount: 10,
        offeringAmount: 10,
        totalAmount: 20,
        status: "partial",
        createdAt: new Date().toISOString(),
      })
      .returning();

    await db.insert(financeSchema.commitmentPayments).values({
      commitmentId: commitment!.id,
      paymentId: 1,
      amountUsd: 5,
      createdAt: new Date().toISOString(),
    });

    const res = await request(`/transactions/${id}`, {
      method: "PUT",
      body: JSON.stringify({ type: "expense" }),
    });
    expect(res.status).toBe(400);
  });
});

async function seedDebt(user: string, balance = 500) {
  const db = getFinanceDb(env.DB);
  const [debt] = await db
    .insert(financeSchema.debts)
    .values({
      userId: user,
      name: "Loan",
      creditor: "Bank",
      type: "personal_loan",
      originalAmount: balance,
      currentBalance: balance,
      currency: "USD",
      paidInstallments: 0,
      createdAt: new Date().toISOString(),
    })
    .returning();
  return debt!;
}

async function createDebtPayment(user: string, debtId: number) {
  const category = await seedIncomeCategory(user);
  return request(
    "/transactions",
    {
      method: "POST",
      body: JSON.stringify({
        ...validIncomeBody(category.id),
        type: "debt_payment",
        debtId,
        amount: 100,
        capitalAmount: 90,
        interestAmount: 10,
      }),
    },
    user,
  );
}

describe("transaction consistency", () => {
  it("changes direction with economic type even if the old direction is supplied", async () => {
    const user = "direction_update";
    const category = await seedIncomeCategory(user);
    const created = await request(
      "/transactions",
      { method: "POST", body: JSON.stringify(validIncomeBody(category.id)) },
      user,
    );
    const { id } = (await created.json()) as { id: number };
    const response = await request(
      `/transactions/${id}`,
      {
        method: "PUT",
        body: JSON.stringify({ type: "expense", flowDirection: "inflow" }),
      },
      user,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      type: "expense",
      flowDirection: "outflow",
    });
    const back = await request(
      `/transactions/${id}`,
      { method: "PUT", body: JSON.stringify({ type: "income" }) },
      user,
    );
    expect(await back.json()).toMatchObject({
      type: "income",
      flowDirection: "inflow",
    });
  });

  it("keeps an incoming transfer incoming through a metadata edit", async () => {
    const user = "incoming_transfer";
    const category = await seedIncomeCategory(user);
    const created = await request(
      "/transactions",
      {
        method: "POST",
        body: JSON.stringify({
          ...validIncomeBody(category.id),
          type: "transfer",
          flowDirection: "inflow",
        }),
      },
      user,
    );
    const { id } = (await created.json()) as { id: number };
    const response = await request(
      `/transactions/${id}`,
      { method: "PUT", body: JSON.stringify({ notes: "My own accounts" }) },
      user,
    );
    expect(await response.json()).toMatchObject({
      type: "transfer",
      flowDirection: "inflow",
    });
  });

  it("recalculates USD and account amounts for a rate-only edit", async () => {
    const user = "rate_update";
    const category = await seedIncomeCategory(user);
    await seedAccount(user, "rate-usd-account");
    const created = await request(
      "/transactions",
      {
        method: "POST",
        body: JSON.stringify({
          ...validIncomeBody(category.id),
          currency: "COP",
          trm: 4000,
          amount: 400000,
          amountInBase: 100,
          amountInSecondary: 400000,
          accountId: "rate-usd-account",
          accountAmount: 100,
        }),
      },
      user,
    );
    const { id } = (await created.json()) as { id: number };
    const response = await request(
      `/transactions/${id}`,
      { method: "PUT", body: JSON.stringify({ trm: 5000 }) },
      user,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      amount: 400000,
      trm: 5000,
      amountInBase: 80,
      amountInSecondary: 400000,
      accountAmount: 80,
    });
    const invalid = await request(
      `/transactions/${id}`,
      { method: "PUT", body: JSON.stringify({ trm: 1 }) },
      user,
    );
    expect(invalid.status).toBe(400);
  });

  it("records included interest once and reverses principal when deleted", async () => {
    const user = "debt_interest_once";
    const debt = await seedDebt(user);
    const created = await createDebtPayment(user, debt.id);
    expect(created.status).toBe(200);
    const { id } = (await created.json()) as { id: number };
    const db = getFinanceDb(env.DB);
    const rows = await db.query.transactions.findMany({
      where: (t, { eq }) => eq(t.userId, user),
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      amount: 100,
      capitalAmount: 90,
      interestAmount: 10,
    });
    expect(
      await db.query.debts.findFirst({
        where: (d, { eq }) => eq(d.id, debt.id),
      }),
    ).toMatchObject({ currentBalance: 410, paidInstallments: 1 });
    expect(
      (await request(`/transactions/${id}`, { method: "DELETE" }, user)).status,
    ).toBe(200);
    expect(
      await db.query.debts.findFirst({
        where: (d, { eq }) => eq(d.id, debt.id),
      }),
    ).toMatchObject({ currentBalance: 500, paidInstallments: 0 });
  });

  it("updates debt principal once and restores the old debt when changing economic type", async () => {
    const user = "debt_edit";
    const debt = await seedDebt(user);
    const created = await createDebtPayment(user, debt.id);
    const { id } = (await created.json()) as { id: number };
    const response = await request(
      `/transactions/${id}`,
      {
        method: "PUT",
        body: JSON.stringify({ amount: 110 }),
      },
      user,
    );
    expect(response.status).toBe(200);
    const db = getFinanceDb(env.DB);
    expect(
      await db.query.debts.findFirst({
        where: (d, { eq }) => eq(d.id, debt.id),
      }),
    ).toMatchObject({ currentBalance: 400, paidInstallments: 1 });
    const converted = await request(
      `/transactions/${id}`,
      { method: "PUT", body: JSON.stringify({ type: "expense" }) },
      user,
    );
    expect(await converted.json()).toMatchObject({
      type: "expense",
      debtId: null,
      capitalAmount: null,
      interestAmount: null,
    });
    expect(
      await db.query.debts.findFirst({
        where: (d, { eq }) => eq(d.id, debt.id),
      }),
    ).toMatchObject({ currentBalance: 500, paidInstallments: 0 });
  });

  it("does not persist a transaction or change another owner's debt", async () => {
    const user = "debt_wrong_owner";
    const debt = await seedDebt("debt_actual_owner");
    const response = await createDebtPayment(user, debt.id);
    expect(response.status).toBe(400);
    const db = getFinanceDb(env.DB);
    expect(
      await db.query.transactions.findMany({
        where: (t, { eq }) => eq(t.userId, user),
      }),
    ).toHaveLength(0);
    expect(
      await db.query.debts.findFirst({
        where: (d, { eq }) => eq(d.id, debt.id),
      }),
    ).toMatchObject({ currentBalance: 500, paidInstallments: 0 });
  });

  it("rejects principal plus interest exceeding the payment", async () => {
    const user = "debt_invalid_split";
    const debt = await seedDebt(user);
    const category = await seedIncomeCategory(user);
    const response = await request(
      "/transactions",
      {
        method: "POST",
        body: JSON.stringify({
          ...validIncomeBody(category.id),
          type: "debt_payment",
          debtId: debt.id,
          capitalAmount: 100,
          interestAmount: 10,
        }),
      },
      user,
    );
    expect(response.status).toBe(400);
  });
});

it("reverses debt principal when its linked Finance invoice is deleted", async () => {
  const user = "delete_debt_invoice";
  const db = getFinanceDb(env.DB);
  const debt = await seedDebt(user);
  const created = await createDebtPayment(user, debt.id);
  const { id: transactionId } = (await created.json()) as { id: number };
  const [invoice] = await db
    .insert(financeSchema.invoices)
    .values({
      userId: user,
      transactionId,
      merchant: "Bank",
      date: "2026-06-12",
      total: 100,
      currency: "USD",
      trm: 1,
      itemCount: 0,
      createdAt: new Date().toISOString(),
    })
    .returning();
  const response = await request(
    `/invoices/${invoice!.id}`,
    { method: "DELETE" },
    user,
  );
  expect(response.status).toBe(200);
  expect(
    await db.query.debts.findFirst({ where: (d, { eq }) => eq(d.id, debt.id) }),
  ).toMatchObject({ currentBalance: 500, paidInstallments: 0 });
  expect(
    await db.query.transactions.findFirst({
      where: (t, { eq }) => eq(t.id, transactionId),
    }),
  ).toBeUndefined();
});

it("rolls back the transaction if its debt update fails inside the D1 batch", async () => {
  const user = "atomic_debt_failure";
  const db = getFinanceDb(env.DB);
  const debt = await seedDebt(user);
  await env.DB.exec(
    `CREATE TRIGGER reject_debt_update BEFORE UPDATE ON finance_debts WHEN old.id = ${debt.id} BEGIN SELECT RAISE(ABORT, 'test failure'); END;`,
  );
  const response = await createDebtPayment(user, debt.id);
  expect(response.status).toBe(500);
  expect(
    await db.query.transactions.findMany({
      where: (t, { eq }) => eq(t.userId, user),
    }),
  ).toHaveLength(0);
  expect(
    await db.query.debts.findFirst({ where: (d, { eq }) => eq(d.id, debt.id) }),
  ).toMatchObject({ currentBalance: 500, paidInstallments: 0 });
});

it("allows only one concurrent payment when their combined principal exceeds the debt", async () => {
  const user = "concurrent_debt_create";
  const db = getFinanceDb(env.DB);
  const debt = await seedDebt(user, 100);
  const category = await seedIncomeCategory(user);
  const body = {
    ...validIncomeBody(category.id),
    type: "debt_payment",
    debtId: debt.id,
    amount: 75,
    capitalAmount: 75,
    interestAmount: 0,
  };
  const responses = await Promise.all(
    [1, 2].map(() =>
      request(
        "/transactions",
        { method: "POST", body: JSON.stringify(body) },
        user,
      ),
    ),
  );
  expect(responses.map((response) => response.status).sort()).toEqual([
    200, 409,
  ]);
  const rows = await db.query.transactions.findMany({
    where: (t, { eq }) => eq(t.userId, user),
  });
  expect(rows).toHaveLength(1);
  expect(rows[0]?.amount).toBe(75);
  expect(
    await db.query.debts.findFirst({ where: (d, { eq }) => eq(d.id, debt.id) }),
  ).toMatchObject({ currentBalance: 25, paidInstallments: 1 });
});

it("does not apply the original payment reversal twice during concurrent edits", async () => {
  const user = "concurrent_debt_edit";
  const db = getFinanceDb(env.DB);
  const debt = await seedDebt(user);
  const created = await createDebtPayment(user, debt.id);
  const { id } = (await created.json()) as { id: number };
  const responses = await Promise.all(
    [150, 175].map((amount) =>
      request(
        `/transactions/${id}`,
        { method: "PUT", body: JSON.stringify({ amount }) },
        user,
      ),
    ),
  );
  expect(responses.map((response) => response.status).sort()).toEqual([
    200, 409,
  ]);
  const transaction = await db.query.transactions.findFirst({
    where: (t, { eq }) => eq(t.id, id),
  });
  expect(
    await db.query.debts.findFirst({ where: (d, { eq }) => eq(d.id, debt.id) }),
  ).toMatchObject({
    currentBalance: 500 - transaction!.capitalAmount!,
    paidInstallments: 1,
  });
});

it("reverses principal only once during concurrent deletes", async () => {
  const user = "concurrent_debt_delete";
  const db = getFinanceDb(env.DB);
  const debt = await seedDebt(user);
  const created = await createDebtPayment(user, debt.id);
  const { id } = (await created.json()) as { id: number };
  const responses = await Promise.all(
    [1, 2].map(() =>
      request(`/transactions/${id}`, { method: "DELETE" }, user),
    ),
  );
  expect(responses.map((response) => response.status).sort()).toEqual([
    200, 409,
  ]);
  expect(
    await db.query.transactions.findFirst({
      where: (t, { eq }) => eq(t.id, id),
    }),
  ).toBeUndefined();
  expect(
    await db.query.debts.findFirst({ where: (d, { eq }) => eq(d.id, debt.id) }),
  ).toMatchObject({ currentBalance: 500, paidInstallments: 0 });
});
