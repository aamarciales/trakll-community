import { describe, expect, it } from "vitest";
import {
  computeAmountsWithActual,
  isUnchangedUnavailableAccount,
  resolveEditedAccountAmount,
} from "./currency";

const rates = { trm: 4_000, eurToUsd: 1.1 };

describe("computeAmountsWithActual account amount", () => {
  it("persists the real debit in the linked account currency", () => {
    expect(
      computeAmountsWithActual(
        10,
        "USD",
        { currency: "COP" },
        39_850,
        "COP",
        rates,
      ),
    ).toEqual({
      amountInBase: 10,
      amountInSecondary: 39_850,
      accountAmount: 39_850,
      trm: 3_985,
    });
  });

  it("derives the account amount from stored equivalents when no real debit was entered", () => {
    expect(
      computeAmountsWithActual(
        40_000,
        "COP",
        { currency: "USD" },
        null,
        "COP",
        rates,
      ).accountAmount,
    ).toBe(10);

    expect(
      computeAmountsWithActual(
        10,
        "USD",
        { currency: "COP" },
        undefined,
        "COP",
        rates,
      ).accountAmount,
    ).toBe(40_000);
  });

  it("uses the transaction amount for a same-currency account", () => {
    expect(
      computeAmountsWithActual(25, "USD", { currency: "USD" }, 10, "COP", rates)
        .accountAmount,
    ).toBe(25);
  });

  it("does not guess a third-currency account amount", () => {
    expect(
      computeAmountsWithActual(
        10,
        "USD",
        { currency: "PEN" },
        null,
        "COP",
        rates,
      ).accountAmount,
    ).toBeNull();
  });
});

describe("resolveEditedAccountAmount", () => {
  it("preserves an archived account's exact stored amount", () => {
    expect(
      resolveEditedAccountAmount({
        derivedAccountAmount: null,
        nextAccountId: "archived-account",
        previousAccountId: "archived-account",
        previousAccountAmount: 39_850,
        accountIsActive: false,
      }),
    ).toBe(39_850);
  });

  it("clears the amount when the account is explicitly unlinked", () => {
    expect(
      resolveEditedAccountAmount({
        derivedAccountAmount: null,
        nextAccountId: null,
        previousAccountId: "archived-account",
        previousAccountAmount: 39_850,
        accountIsActive: false,
      }),
    ).toBeNull();
  });

  it("identifies when an unavailable account association must be left untouched", () => {
    expect(
      isUnchangedUnavailableAccount(
        "archived-account",
        "archived-account",
        false,
      ),
    ).toBe(true);
    expect(isUnchangedUnavailableAccount(null, "archived-account", false)).toBe(
      false,
    );
  });
});
