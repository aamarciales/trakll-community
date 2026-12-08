import { describe, expect, it } from "vitest";
import { shouldClearActualAmount } from "./account-amount-form";

describe("shouldClearActualAmount", () => {
  it("preserves the amount while account and currency remain unchanged", () => {
    expect(
      shouldClearActualAmount(
        { accountId: "account-a", currency: "USD" },
        { accountId: "account-a", currency: "USD" },
      ),
    ).toBe(false);
  });

  it("clears the amount when the selected account changes", () => {
    expect(
      shouldClearActualAmount(
        { accountId: "account-a", currency: "USD" },
        { accountId: "account-b", currency: "USD" },
      ),
    ).toBe(true);
  });

  it("clears the amount when the transaction currency changes", () => {
    expect(
      shouldClearActualAmount(
        { accountId: "account-a", currency: "USD" },
        { accountId: "account-a", currency: "COP" },
      ),
    ).toBe(true);
  });

  it("treats undefined and null as the same empty association", () => {
    expect(
      shouldClearActualAmount(
        { accountId: undefined, currency: "COP" },
        { accountId: null, currency: "COP" },
      ),
    ).toBe(false);
  });
});
