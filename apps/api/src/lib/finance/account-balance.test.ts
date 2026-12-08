import { describe, expect, it } from "vitest";
import { getMovementAmountInAccountCurrency } from "./account-balance";

describe("getMovementAmountInAccountCurrency", () => {
  it("uses the persisted account amount when the transaction currency differs", () => {
    expect(
      getMovementAmountInAccountCurrency(
        {
          amount: 10,
          currency: "USD",
          amountInBase: 10,
          amountInSecondary: 40_000,
          secondaryCurrency: "COP",
          accountAmount: 39_850,
        },
        "COP",
      ),
    ).toBe(39_850);
  });

  it("uses the original amount when transaction and account currencies match", () => {
    expect(
      getMovementAmountInAccountCurrency(
        {
          amount: 62_298,
          currency: "COP",
          amountInBase: 19.47,
          amountInSecondary: 62_298,
          secondaryCurrency: "COP",
        },
        "COP",
      ),
    ).toBe(62_298);
  });

  it("uses stored equivalents for legacy USD and secondary-currency accounts", () => {
    const transaction = {
      amount: 10,
      currency: "EUR" as const,
      amountInBase: 11,
      amountInSecondary: 35_200,
      secondaryCurrency: "COP" as const,
    };

    expect(getMovementAmountInAccountCurrency(transaction, "USD")).toBe(11);
    expect(getMovementAmountInAccountCurrency(transaction, "COP")).toBe(35_200);

    expect(
      getMovementAmountInAccountCurrency(
        { ...transaction, secondaryCurrency: undefined },
        "COP",
      ),
    ).toBe(35_200);
  });

  it("falls back to the account currency cross-rate for a legacy third currency", () => {
    expect(
      getMovementAmountInAccountCurrency(
        {
          amount: 10,
          currency: "USD",
          amountInBase: 10,
          amountInSecondary: 32_000,
          secondaryCurrency: "COP",
        },
        "PEN",
      ),
    ).toBe(37);
  });
});
