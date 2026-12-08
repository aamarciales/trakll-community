import { describe, expect, it } from "vitest";
import type { FinanceAccount } from "@finance/types/domain";
import { calculateAccountCapital } from "./account-capital";

function account(
  id: string,
  currency: FinanceAccount["currency"],
  currentBalance: number,
): FinanceAccount {
  return {
    id,
    name: id,
    currency,
    openingBalance: currentBalance,
    openingBalanceDate: "2026-08-30",
    currentBalance,
    archivedAt: null,
    createdAt: "2026-08-30T00:00:00.000Z",
    updatedAt: "2026-08-30T00:00:00.000Z",
  };
}

describe("calculateAccountCapital", () => {
  const rates = {
    secondaryCurrency: "COP" as const,
    secondaryUnitsPerUsd: 3_200,
    eurToUsd: 1.1,
  };

  it("returns an empty summary when there are no accounts", () => {
    const result = calculateAccountCapital([], rates);

    expect(result).toEqual({
      rows: [],
      totalUsd: 0,
      totalInSecondary: 0,
    });
  });

  it("keeps USD balances and converts them to the secondary currency", () => {
    const result = calculateAccountCapital(
      [account("Wise", "USD", 10.25)],
      rates,
    );

    expect(result.rows[0]?.amountUsd).toBe(10.25);
    expect(result.rows[0]?.amountInSecondary).toBe(32_800);
  });

  it("converts EUR balances through the configured EUR to USD rate", () => {
    const result = calculateAccountCapital(
      [account("EUR account", "EUR", 20)],
      rates,
    );

    expect(result.rows[0]?.amountUsd).toBeCloseTo(22, 6);
    expect(result.rows[0]?.amountInSecondary).toBeCloseTo(70_400, 6);
  });

  it("converts secondary-currency balances through its live USD rate", () => {
    const result = calculateAccountCapital(
      [account("Nu", "COP", 6_400)],
      rates,
    );

    expect(result.rows[0]?.amountUsd).toBeCloseTo(2, 6);
    expect(result.rows[0]?.amountInSecondary).toBe(6_400);
  });

  it("uses the currency-specific USD cross-rate for a PEN account", () => {
    const result = calculateAccountCapital(
      [account("BCP Soles", "PEN", 0.73)],
      rates,
    );

    expect(result.totalUsd).toBeCloseTo(0.73 / 3.7, 6);
    expect(result.totalInSecondary).toBeCloseTo((0.73 / 3.7) * 3_200, 6);
  });

  it("preserves negative balances so liabilities reduce available capital", () => {
    const result = calculateAccountCapital(
      [account("Nu", "COP", 25_803.59), account("Nu Crédito", "COP", -994_884)],
      rates,
    );

    expect(result.totalInSecondary).toBeCloseTo(-969_080.41, 2);
  });

  it("sums only the real account rows supplied by the accounts endpoint", () => {
    const result = calculateAccountCapital(
      [account("ARQ", "USD", 1.37), account("Wise", "USD", 2)],
      rates,
    );

    expect(result.rows.map((row) => row.account.name)).toEqual(["ARQ", "Wise"]);
    expect(result.totalUsd).toBeCloseTo(3.37, 6);
  });
});
