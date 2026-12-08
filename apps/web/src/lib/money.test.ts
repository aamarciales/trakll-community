import { describe, expect, it } from "vitest";
import { formatMoney, formatMoneyAxisTick } from "./money";

describe("formatMoney", () => {
  it("keeps cents on USD and EUR amounts over $100", () => {
    expect(formatMoney(14_350, "USD")).toBe("$143.50");
    expect(formatMoney(11_783, "USD")).toBe("$117.83");
    expect(formatMoney(50, "USD")).toBe("$0.50");
    expect(formatMoney(14_350, "EUR")).toBe("143.50 €");
  });

  it("puts the minus before the currency mark", () => {
    expect(formatMoney(-12, "USD")).toBe("-$0.12");
    expect(formatMoney(-14_350, "EUR")).toBe("-143.50 €");
  });

  it("keeps COP cents up to 2 decimals and hides .00 on a whole peso", () => {
    expect(formatMoney(1, "COP")).toBe("$0.01");
    expect(formatMoney(50, "COP")).toBe("$0.50");
    expect(formatMoney(150, "COP")).toBe("$1.50");
    expect(formatMoney(150_050, "COP")).toBe("$1,500.50");
    expect(formatMoney(150_000, "COP")).toBe("$1,500");
    expect(formatMoney(-150_000, "COP")).toBe("-$1,500");
  });

  it("never shows a signed zero", () => {
    expect(formatMoney(-1, "COP")).toBe("-$0.01");
    expect(formatMoney(-12, "COP")).toBe("-$0.12");
    expect(formatMoney(-1, "USD")).toBe("-$0.01");
    expect(formatMoney(-12, "USD")).toBe("-$0.12");
    expect(formatMoney(0, "COP")).toBe("$0");
    expect(formatMoney(0, "USD")).toBe("$0.00");
    expect(formatMoneyAxisTick(-1, "USD")).toBe("$0");
    expect(formatMoneyAxisTick(-12, "USD")).toBe("$0");
    expect(formatMoneyAxisTick(-12, "COP")).toBe("$0");
    expect(formatMoneyAxisTick(-1, "EUR")).toBe("0 €");
  });
});

describe("formatMoneyAxisTick", () => {
  it("uses compact ticks while formatMoney stays exact for the same cents", () => {
    expect(formatMoneyAxisTick(420_000_000, "COP")).toBe("$4.2M");
    expect(formatMoney(420_000_000, "COP")).toBe("$4,200,000");
    expect(formatMoneyAxisTick(120_000, "USD")).toBe("$1.2k");
    expect(formatMoney(120_000, "USD")).toBe("$1,200.00");
    expect(formatMoneyAxisTick(123_456, "USD")).toBe("$1.2k");
    expect(formatMoney(123_456, "USD")).toBe("$1,234.56");
    expect(formatMoneyAxisTick(95_000, "USD")).toBe("$950");
    expect(formatMoney(95_000, "USD")).toBe("$950.00");
    expect(formatMoneyAxisTick(-125_000, "EUR")).toBe("-1.3k €");
    expect(formatMoney(-125_000, "EUR")).toBe("-1,250.00 €");
  });
});
