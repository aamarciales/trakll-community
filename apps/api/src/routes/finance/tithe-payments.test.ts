import { env } from "cloudflare:test";
import { describe, expect, it, vi } from "vitest";
import { Hono, type Context, type Next } from "hono";
import { eq } from "drizzle-orm";
import { financeSchema as schema, getFinanceDb } from "../../db/finance-db";
import type {
  TitheFunding,
  TithePayment,
  TithePaymentDetail,
} from "@timeflow/shared";
vi.mock("../../middleware/auth", () => ({
  requireAuth: (
    c: Context<{ Bindings: Env; Variables: { userId: string } }>,
    next: Next,
  ) => {
    c.set("userId", c.req.header("x-test-user") ?? "tithe_test");
    return next();
  },
}));
import paymentsRoute from "./tithe-payments";
import commitmentsRoute from "./tithe-commitments";
import transactionsRoute from "./transactions";
const app = new Hono<{ Bindings: Env }>();
app.route("/payments", paymentsRoute);
app.route("/commitments", commitmentsRoute);
app.route("/transactions", transactionsRoute);
const db = getFinanceDb(env.DB);
function request(
  path: string,
  user: string,
  body?: unknown,
  method = body ? "POST" : "GET",
) {
  return app.request(
    path,
    {
      method,
      headers: { "Content-Type": "application/json", "x-test-user": user },
      body: body ? JSON.stringify(body) : undefined,
    },
    env,
  );
}
async function fixture(user: string, amount = 400000, usd = 100) {
  const now = new Date().toISOString();
  const [cat] = await db
    .insert(schema.categories)
    .values({
      userId: user,
      name: "Diezmo y Ofrenda",
      color: "#000000",
      icon: "wallet",
      type: "expense",
      isSystem: false,
    })
    .returning();
  const [tx] = await db
    .insert(schema.transactions)
    .values({
      userId: user,
      date: "2026-09-16",
      type: "expense",
      concept: "Church payment",
      categoryId: cat!.id,
      amount,
      currency: "COP",
      trm: 4000,
      amountInBase: usd,
      amountInSecondary: amount,
      secondaryCurrency: "COP",
      flowDirection: "outflow",
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  const commitments = await db
    .insert(schema.titheCommitments)
    .values(
      ["pending", "debt"].map((status, i) => ({
        userId: user,
        incomeTransactionId: tx!.id,
        date: i ? "2026-06-01" : "2026-09-01",
        incomeAmount: 500,
        incomeCurrency: "USD" as const,
        incomeTrm: 4000,
        incomeAmountBase: 500,
        tithePercent: 10,
        offeringPercent: 5,
        titheAmount: 50,
        offeringAmount: 25,
        totalAmount: 75,
        status: status as "pending" | "debt",
        createdAt: now,
      })),
    )
    .returning();
  return { tx: tx!, cms: commitments };
}
async function funding(user: string) {
  return (await (
    await request("/payments/available", user)
  ).json()) as TitheFunding[];
}
async function history(user: string) {
  return (await (await request("/payments", user)).json()) as TithePayment[];
}
function distribute(
  user: string,
  tx: number,
  amounts: { commitmentId: number; amountCents: number }[],
  expectedAllocatedCents = 0,
) {
  return request("/payments/distribute", user, {
    transactionId: tx,
    expectedAllocatedCents,
    allocations: amounts,
  });
}

describe("unified tithe payments", () => {
  it("distributes one payment across recent and historical commitments without a second expense", async () => {
    const user = "tithe_mixed";
    const { tx, cms } = await fixture(user);
    const res = await distribute(user, tx.id, [
      { commitmentId: cms[0]!.id, amountCents: 30000000 },
      { commitmentId: cms[1]!.id, amountCents: 10000000 },
    ]);
    expect(res.status).toBe(200);
    expect((await funding(user))[0]!.availableCents).toBe(0);
    const rows = (await (await request("/commitments", user)).json()) as {
      status: string;
      amountPaidUsd: number;
    }[];
    expect(rows.map((r) => r.status)).toEqual(["paid", "partial"]);
    expect(rows.map((r) => r.amountPaidUsd)).toEqual([75, 25]);
    expect((await history(user))[0]!.allocations).toHaveLength(2);
    expect(
      await db.query.transactions.findMany({
        where: eq(schema.transactions.userId, user),
      }),
    ).toHaveLength(1);
  });
  it("hides previously linked payments while preserving legacy distribution compatibility", async () => {
    const user = "tithe_remainder";
    const { tx, cms } = await fixture(user);
    const allocation = [{ commitmentId: cms[0]!.id, amountCents: 10000000 }];
    expect((await distribute(user, tx.id, allocation)).status).toBe(200);
    expect((await funding(user))[0]!.availableCents).toBe(0);
    expect((await distribute(user, tx.id, allocation)).status).toBe(409);
    expect(
      (
        await distribute(
          user,
          tx.id,
          [{ commitmentId: cms[1]!.id, amountCents: 30000000 }],
          10000000,
        )
      ).status,
    ).toBe(200);
    expect(await history(user)).toHaveLength(1);
  });
  it("rejects overpayment atomically, including when only the second commitment is invalid", async () => {
    const user = "tithe_over";
    const { tx, cms } = await fixture(user);
    expect(
      (
        await distribute(user, tx.id, [
          { commitmentId: cms[0]!.id, amountCents: 50000000 },
        ])
      ).status,
    ).toBe(409);
    expect(
      (
        await distribute(user, tx.id, [
          { commitmentId: cms[0]!.id, amountCents: 4000000 },
          { commitmentId: cms[1]!.id, amountCents: 36000000 },
        ])
      ).status,
    ).toBe(409);
    expect(await history(user)).toHaveLength(0);
    expect((await funding(user))[0]!.availableCents).toBe(40000000);
  });
  it("scopes both payment and commitments to the owner", async () => {
    const a = await fixture("tithe_owner_a"),
      b = await fixture("tithe_owner_b");
    expect(
      (
        await distribute("tithe_owner_a", b.tx.id, [
          { commitmentId: a.cms[0]!.id, amountCents: 100000 },
        ])
      ).status,
    ).toBe(404);
    expect(
      (
        await distribute("tithe_owner_a", a.tx.id, [
          { commitmentId: b.cms[0]!.id, amountCents: 100000 },
        ])
      ).status,
    ).toBe(409);
    expect(await history("tithe_owner_a")).toHaveLength(0);
  });
  it("serializes concurrent distributions of the same payment", async () => {
    const user = "tithe_race";
    const { tx, cms } = await fixture(user);
    const replies = await Promise.all([
      distribute(user, tx.id, [
        { commitmentId: cms[0]!.id, amountCents: 20000000 },
      ]),
      distribute(user, tx.id, [
        { commitmentId: cms[1]!.id, amountCents: 20000000 },
      ]),
    ]);
    expect(replies.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await funding(user))[0]!.allocatedCents).toBe(20000000);
  });
  it("closes legacy linked payments without inventing FX residuals", async () => {
    const user = "tithe_legacy";
    const { tx, cms } = await fixture(user);
    const [p] = await db
      .insert(schema.tithePayments)
      .values({
        userId: user,
        date: tx.date,
        amountUsd: 100,
        currency: "COP",
        paidTo: "Church",
        type: "both",
        transactionId: tx.id,
        createdAt: tx.createdAt,
      })
      .returning();
    await db.insert(schema.commitmentPayments).values({
      commitmentId: cms[1]!.id,
      paymentId: p!.id,
      amountUsd: 25,
      createdAt: tx.createdAt,
    });
    expect((await funding(user))[0]!.availableCents).toBe(0);
    const links = (await history(user))[0]!.allocations;
    expect(
      links.find((l) => l.commitmentId === cms[1]!.id)?.amountCents,
    ).toBeNull();
  });
  it("unlinking restores partial balances and keeps the original expense", async () => {
    const user = "tithe_unlink";
    const { tx, cms } = await fixture(user);
    await distribute(user, tx.id, [
      { commitmentId: cms[0]!.id, amountCents: 30000000 },
    ]);
    const [p] = await history(user);
    expect(
      (await request(`/payments/${p!.id}`, "someone_else", undefined, "DELETE"))
        .status,
    ).toBe(404);
    expect(
      (await request(`/commitments/${cms[0]!.id}`, user, undefined, "DELETE"))
        .status,
    ).toBe(409);
    expect(
      (await request(`/payments/${p!.id}`, user, undefined, "DELETE")).status,
    ).toBe(200);
    expect((await funding(user))[0]!.availableCents).toBe(40000000);
    const rows = (await (await request("/commitments", user)).json()) as {
      status: string;
      amountPaidUsd: number;
    }[];
    expect(rows[0]!.status).toBe("pending");
    expect(rows[0]!.amountPaidUsd).toBe(0);
  });
  it("registers exactly one expense and a linked payment with no invented allocations", async () => {
    const user = "tithe_register";
    await fixture(user);
    const res = await request("/payments", user, {
      date: "2026-09-16",
      amountCents: 20000000,
      currency: "COP",
      trm: 4000,
      destination: "Church",
    });
    expect(res.status).toBe(201);
    const result = (await res.json()) as { transactionId: number };
    const [p] = await history(user);
    expect(p!.transactionId).toBe(result.transactionId);
    expect(p!.allocations).toEqual([]);
    expect(
      (await funding(user)).find(
        (s) => s.transactionId === result.transactionId,
      )?.availableCents,
    ).toBe(20000000);
  });
  it("does not mark a short payment complete using the old FX tolerance", async () => {
    const user = "tithe_strict";
    const { tx, cms } = await fixture(user);
    await distribute(user, tx.id, [
      { commitmentId: cms[0]!.id, amountCents: 29900000 },
    ]);
    const rows = (await (await request("/commitments", user)).json()) as {
      status: string;
    }[];
    expect(rows[0]!.status).toBe("partial");
  });
  it("rolls back the payment and every allocation if a later link fails", async () => {
    const user = "tithe_rollback";
    const { tx, cms } = await fixture(user);
    await env.DB.prepare(
      `CREATE TRIGGER tithe_test_failure BEFORE INSERT ON finance_commitment_payments WHEN NEW.commitment_id=${cms[1]!.id} BEGIN SELECT RAISE(ABORT, 'tithe test failure'); END`,
    ).run();
    try {
      const response = await distribute(user, tx.id, [
        { commitmentId: cms[0]!.id, amountCents: 10000000 },
        { commitmentId: cms[1]!.id, amountCents: 10000000 },
      ]);
      expect(response.status).toBe(500);
      expect(await history(user)).toHaveLength(0);
      expect((await funding(user))[0]!.allocatedCents).toBe(0);
    } finally {
      await env.DB.prepare("DROP TRIGGER tithe_test_failure").run();
    }
  });
  it("keeps original COP cents exact across separate distributions", async () => {
    const user = "tithe_cop_exact";
    const { tx, cms } = await fixture(user, 391199, 126.17);
    expect(
      (
        await distribute(user, tx.id, [
          { commitmentId: cms[0]!.id, amountCents: 20000000 },
        ])
      ).status,
    ).toBe(200);
    expect((await funding(user))[0]!.availableCents).toBe(0);
    expect(
      (
        await distribute(
          user,
          tx.id,
          [{ commitmentId: cms[1]!.id, amountCents: 19119900 }],
          20000000,
        )
      ).status,
    ).toBe(200);
    expect((await funding(user))[0]!.availableCents).toBe(0);
    expect((await funding(user))[0]!.allocatedUsdCents).toBe(12617);
  });
  it("protects a distributed payment from amount edits", async () => {
    const user = "tithe_edit";
    const { tx, cms } = await fixture(user);
    await distribute(user, tx.id, [
      { commitmentId: cms[0]!.id, amountCents: 10000000 },
    ]);
    expect(
      (await request(`/transactions/${tx.id}`, user, { amount: 1 }, "PUT"))
        .status,
    ).toBe(409);
    expect((await funding(user))[0]!.amountCents).toBe(40000000);
  });
  it("recomputes a paid commitment as partial when another payment is retained", async () => {
    const user = "tithe_delete_partial";
    const { tx, cms } = await fixture(user);
    await distribute(user, tx.id, [
      { commitmentId: cms[0]!.id, amountCents: 20000000 },
    ]);
    const second = await request("/payments", user, {
      date: "2026-09-16",
      amountCents: 10000000,
      currency: "COP",
      trm: 4000,
      destination: "Church",
    });
    const { transactionId } = (await second.json()) as {
      transactionId: number;
    };
    await distribute(user, transactionId, [
      { commitmentId: cms[0]!.id, amountCents: 10000000 },
    ]);
    const payment = (await history(user)).find(
      (p) => p.transactionId === tx.id,
    )!;
    await request(`/payments/${payment.id}`, user, undefined, "DELETE");
    const rows = (await (await request("/commitments", user)).json()) as {
      status: string;
      amountPaidUsd: number;
    }[];
    expect(rows[0]!.status).toBe("partial");
    expect(rows[0]!.amountPaidUsd).toBe(25);
  });
  it("shows the original transaction, deduplicated payment receipts and income documents", async () => {
    const user = "tithe_detail";
    const { tx, cms } = await fixture(user);
    const receipt = `/api/finance/files/${user}/receipt.png`;
    const invoiceReceipt = `/api/finance/files/${user}/invoice.pdf`;
    const incomeReceipt = `/api/finance/files/${user}/income.pdf`;
    const [income] = await db
      .insert(schema.transactions)
      .values({
        ...tx,
        id: undefined,
        type: "income",
        concept: "Design project income",
        amount: 500,
        currency: "USD",
        amountInBase: 500,
        attachments: [incomeReceipt],
      })
      .returning();
    await db
      .update(schema.titheCommitments)
      .set({ incomeTransactionId: income!.id })
      .where(eq(schema.titheCommitments.id, cms[0]!.id));
    await db
      .update(schema.transactions)
      .set({ notes: "Receipt reference 123", attachments: [receipt] })
      .where(eq(schema.transactions.id, tx.id));
    await db.insert(schema.invoices).values({
      userId: user,
      transactionId: tx.id,
      date: tx.date,
      merchant: "Church",
      total: tx.amount,
      currency: tx.currency,
      trm: tx.trm,
      itemCount: 0,
      attachmentUrl: invoiceReceipt,
      createdAt: tx.createdAt,
    });
    await distribute(user, tx.id, [
      { commitmentId: cms[0]!.id, amountCents: 10000000 },
    ]);
    const [p] = await history(user);
    await db
      .update(schema.tithePayments)
      .set({
        paidTo: "Existing transaction",
        attachmentUrl: receipt,
        notes: "Payment note",
      })
      .where(eq(schema.tithePayments.id, p!.id));
    const response = await request(`/payments/${p!.id}`, user);
    expect(response.status).toBe(200);
    const detail = (await response.json()) as TithePaymentDetail;
    expect(detail.payment.transactionConcept).toBe("Church payment");
    expect(detail.transaction?.notes).toBe("Receipt reference 123");
    expect(detail.payment.notes).toBe("Payment note");
    expect(detail.attachments).toEqual([receipt, invoiceReceipt]);
    expect(detail.commitments[0]).toMatchObject({
      concept: "Design project income",
      allocatedUsdCents: 2500,
      allocatedOriginalCents: 10000000,
      remainingUsdCents: 5000,
      attachments: [incomeReceipt],
    });
    expect(detail.funding?.availableCents).toBe(0);
  });
  it("never exposes another owner's payment or corrupt cross-owner transaction links", async () => {
    const a = await fixture("tithe_detail_owner_a"),
      b = await fixture("tithe_detail_owner_b");
    await distribute("tithe_detail_owner_a", a.tx.id, [
      { commitmentId: a.cms[0]!.id, amountCents: 10000000 },
    ]);
    const [p] = await history("tithe_detail_owner_a");
    expect(
      (await request(`/payments/${p!.id}`, "tithe_detail_owner_b")).status,
    ).toBe(404);
    await db
      .update(schema.transactions)
      .set({
        attachments: ["/api/finance/files/tithe_detail_owner_b/private.png"],
      })
      .where(eq(schema.transactions.id, b.tx.id));
    await db
      .update(schema.tithePayments)
      .set({ transactionId: b.tx.id })
      .where(eq(schema.tithePayments.id, p!.id));
    await db
      .update(schema.titheCommitments)
      .set({ incomeTransactionId: b.tx.id })
      .where(eq(schema.titheCommitments.id, a.cms[0]!.id));
    const detail = (await (
      await request(`/payments/${p!.id}`, "tithe_detail_owner_a")
    ).json()) as TithePaymentDetail;
    expect(detail.transaction).toBeNull();
    expect(detail.payment.transactionConcept).toBeNull();
    expect(detail.attachments).toEqual([]);
    expect(detail.commitments[0]?.attachments).toEqual([]);
    expect(detail.commitments[0]?.incomeTransactionId).toBeNull();
  });
  it("retains historical records when the original transaction is missing", async () => {
    const user = "tithe_detail_missing";
    const { tx, cms } = await fixture(user);
    const [p] = await db
      .insert(schema.tithePayments)
      .values({
        userId: user,
        date: tx.date,
        amountUsd: 100,
        currency: "COP",
        paidTo: "Existing transaction",
        transactionId: tx.id,
        attachmentUrl: `/api/finance/files/${user}/old.pdf`,
        type: "both",
        createdAt: tx.createdAt,
      })
      .returning();
    await db.insert(schema.commitmentPayments).values({
      commitmentId: cms[0]!.id,
      paymentId: p!.id,
      amountUsd: 25,
      createdAt: tx.createdAt,
    });
    await db
      .delete(schema.transactions)
      .where(eq(schema.transactions.id, tx.id));
    const response = await request(`/payments/${p!.id}`, user);
    expect(response.status).toBe(200);
    const detail = (await response.json()) as TithePaymentDetail;
    expect(detail.transaction).toBeNull();
    expect(detail.funding).toBeNull();
    expect(detail.attachments).toEqual([`/api/finance/files/${user}/old.pdf`]);
    expect(detail.commitments[0]).toMatchObject({
      allocatedOriginalCents: null,
      allocatedUsdCents: 2500,
      incomeTransactionId: null,
      remainingUsdCents: 5000,
    });
  });
  it("groups repeated allocations but keeps other payments separate from this payment's contribution", async () => {
    const user = "tithe_detail_totals";
    const { tx, cms } = await fixture(user);
    await distribute(user, tx.id, [
      { commitmentId: cms[0]!.id, amountCents: 4000000 },
    ]);
    await distribute(
      user,
      tx.id,
      [{ commitmentId: cms[0]!.id, amountCents: 4000000 }],
      4000000,
    );
    const second = await request("/payments", user, {
      date: tx.date,
      amountCents: 4000000,
      currency: "COP",
      trm: 4000,
      destination: "Church",
    });
    const { transactionId } = (await second.json()) as {
      transactionId: number;
    };
    await distribute(user, transactionId, [
      { commitmentId: cms[0]!.id, amountCents: 4000000 },
    ]);
    const p = (await history(user)).find((p) => p.transactionId === tx.id)!;
    const detail = (await (
      await request(`/payments/${p.id}`, user)
    ).json()) as TithePaymentDetail;
    expect(detail.commitments).toHaveLength(1);
    expect(detail.commitments[0]).toMatchObject({
      allocatedUsdCents: 2000,
      paidUsdCents: 3000,
      remainingUsdCents: 4500,
      allocatedOriginalCents: 8000000,
    });
    expect((await request("/payments/not-an-id", user)).status).toBe(404);
  });
});

describe("commitment-based settlement", () => {
  it("settles 391199 COP against 150 USD, deriving its own rate without a residual", async () => {
    const user = "settle_exact";
    const { tx, cms } = await fixture(user, 391199, 126.175);
    const body = {
      transactionId: tx.id,
      expectedCurrency: "COP",
      expectedAmountCents: 39119900,
      commitments: cms.map((c) => ({
        commitmentId: c.id,
        expectedRemainingUsdCents: 7500,
      })),
    };
    expect((await request("/payments/settle", user, body)).status).toBe(200);
    const [p] = await history(user);
    expect(p!.amountUsd).toBe(150);
    expect(p!.allocations.map((a) => a.amountUsdCents)).toEqual([7500, 7500]);
    expect(p!.allocations.reduce((s, a) => s + a.amountCents!, 0)).toBe(
      39119900,
    );
    expect((await funding(user))[0]!.availableCents).toBe(0);
    expect((await funding(user))[0]!.amountUsdCents).toBe(15000);
    const rows = (await (await request("/commitments", user)).json()) as {
      status: string;
    }[];
    expect(rows.every((c) => c.status === "paid")).toBe(true);
    const original = await db.query.transactions.findFirst({
      where: eq(schema.transactions.id, tx.id),
    });
    expect(original!.amountInBase).toBe(tx.amountInBase);
    expect((await request("/payments/settle", user, body)).status).toBe(409);
    expect(
      (await request(`/payments/${p!.id}`, user, undefined, "DELETE")).status,
    ).toBe(200);
    expect((await funding(user))[0]!.availableCents).toBe(39119900);
  });
  it("rejects stale balances, duplicate commitments and foreign owners atomically", async () => {
    const user = "settle_guard";
    const { tx, cms } = await fixture(user);
    const foreign = await fixture("settle_foreign");
    for (const selections of [
      [{ commitmentId: cms[0]!.id, expectedRemainingUsdCents: 7400 }],
      [{ commitmentId: foreign.cms[0]!.id, expectedRemainingUsdCents: 7500 }],
    ]) {
      expect(
        (
          await request("/payments/settle", user, {
            transactionId: tx.id,
            expectedCurrency: "COP",
            expectedAmountCents: 40000000,
            commitments: selections,
          })
        ).status,
      ).toBe(409);
      expect(await history(user)).toHaveLength(0);
    }
    const selection = {
      commitmentId: cms[0]!.id,
      expectedRemainingUsdCents: 7500,
    };
    expect(
      (
        await request("/payments/settle", user, {
          transactionId: tx.id,
          expectedCurrency: "COP",
          expectedAmountCents: 40000000,
          commitments: [selection, selection],
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await request("/payments/settle", "settle_foreign", {
          transactionId: tx.id,
          expectedCurrency: "COP",
          expectedAmountCents: 40000000,
          commitments: [selection],
        })
      ).status,
    ).toBe(404);
  });
  it("allows only one concurrent settlement of a payment", async () => {
    const user = "settle_race";
    const { tx, cms } = await fixture(user);
    const results = await Promise.all(
      cms.map((cm) =>
        request("/payments/settle", user, {
          transactionId: tx.id,
          expectedCurrency: "COP",
          expectedAmountCents: 40000000,
          commitments: [
            { commitmentId: cm.id, expectedRemainingUsdCents: 7500 },
          ],
        }),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await history(user))[0]!.allocations).toHaveLength(1);
  });
});

describe("settlement source and partial balances", () => {
  it("rejects a changed source amount or currency without creating payment history", async () => {
    const user = "settle_changed_source";
    const { tx, cms } = await fixture(user);
    for (const expected of [
      { expectedAmountCents: 39999999, expectedCurrency: "COP" },
      { expectedAmountCents: 40000000, expectedCurrency: "EUR" },
    ]) {
      const res = await request("/payments/settle", user, {
        transactionId: tx.id,
        ...expected,
        commitments: [
          { commitmentId: cms[0]!.id, expectedRemainingUsdCents: 7500 },
        ],
      });
      expect(res.status).toBe(409);
      expect(await history(user)).toHaveLength(0);
    }
  });
  it("settles only the remaining obligation and conserves all original cents", async () => {
    const user = "settle_partial_balance";
    const { tx, cms } = await fixture(user, 391199.01, 126.18);
    const prior = await fixture(user, 100000, 25);
    expect(
      (
        await distribute(user, prior.tx.id, [
          { commitmentId: cms[0]!.id, amountCents: 10000000 },
        ])
      ).status,
    ).toBe(200);
    const res = await request("/payments/settle", user, {
      transactionId: tx.id,
      expectedAmountCents: 39119901,
      expectedCurrency: "COP",
      commitments: [
        { commitmentId: cms[0]!.id, expectedRemainingUsdCents: 5000 },
        { commitmentId: cms[1]!.id, expectedRemainingUsdCents: 7500 },
      ],
    });
    expect(res.status).toBe(200);
    const p = (await history(user)).find((p) => p.transactionId === tx.id)!;
    expect(p.amountUsd).toBe(125);
    expect(p.allocations.reduce((s, a) => s + a.amountCents!, 0)).toBe(
      39119901,
    );
    const rows = (await (await request("/commitments", user)).json()) as {
      id: number;
      status: string;
      amountPaidUsd: number;
    }[];
    expect(
      rows
        .filter((c) => cms.some((cm) => cm.id === c.id))
        .every((c) => c.status === "paid" && c.amountPaidUsd === 75),
    ).toBe(true);
  });
});
