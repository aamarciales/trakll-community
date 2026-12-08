import { describe, expect, it } from "vitest";
import { amountCents, sumCents } from "./money";

describe("amountCents", () => {
  it("computes billable amount from seconds and rate", () => {
    expect(amountCents(3600, 10000)).toBe(10000);
    expect(amountCents(1800, 10000)).toBe(5000);
  });
});

describe("sumCents", () => {
  it("sums integer cents", () => {
    expect(sumCents([100, 200, 300])).toBe(600);
  });
});
