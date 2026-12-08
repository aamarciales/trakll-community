import { describe, expect, it } from "vitest";
import { formatMoneyExact } from "./format-display";
import { formatMoney } from "./money";

describe("formatMoney", () => {
  it("keeps cents on amounts over $100 so headers match line items", () => {
    expect(formatMoney(14_350, "USD")).toBe("$143.50");
    expect(formatMoney(11_783, "USD")).toBe("$117.83");
    expect(formatMoney(50, "USD")).toBe("$0.50");
    expect(formatMoneyExact(14_350, "EUR")).toBe(formatMoney(14_350, "EUR"));
    expect(formatMoneyExact(14_350, "EUR")).toBe("143.50 €");
  });
});
