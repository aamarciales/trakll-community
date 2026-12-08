import { describe, expect, it } from "vitest";
import type { Transaction } from "@finance/types/domain";
import { buildDefaults } from "./tx-form-defaults";

describe("buildDefaults", () => {
  it("preserves the stored account-currency amount while editing", () => {
    const transaction: Transaction = {
      id: 1,
      date: "2026-08-30",
      type: "expense",
      concept: "Compra",
      categoryId: 1,
      amount: 40_000,
      accountAmount: 10,
      currency: "COP",
      trm: 4_000,
      amountInBase: 10,
      amountInSecondary: 40_000,
      accountId: "usd-account",
      createdAt: "2026-08-30T12:00:00.000Z",
      updatedAt: "2026-08-30T12:00:00.000Z",
    };

    const defaults = buildDefaults(transaction, { trm: 5_000 }, "COP");

    expect(defaults.accountId).toBe("usd-account");
    expect(defaults.actualAmount).toBe(10);
    expect(defaults.trm).toBe(4_000);
  });

  it("does not infer an account amount for a legacy transaction", () => {
    const transaction: Transaction = {
      id: 2,
      date: "2026-08-30",
      type: "expense",
      concept: "Compra antigua",
      categoryId: 1,
      amount: 10,
      currency: "USD",
      trm: 3_500,
      amountInBase: 10,
      amountInSecondary: 35_000,
      accountId: "legacy-account",
      createdAt: "2026-08-30T12:00:00.000Z",
      updatedAt: "2026-08-30T12:00:00.000Z",
    };

    const defaults = buildDefaults(transaction, { trm: 4_000 }, "COP");

    expect(defaults.actualAmount).toBeNull();
  });
});
