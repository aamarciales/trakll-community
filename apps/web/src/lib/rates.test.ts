import { describe, expect, it } from "vitest";
import { centsToDollarsString, dollarsToCents } from "./rates";

describe("dollarsToCents", () => {
  it("parses dollars without float math", () => {
    expect(dollarsToCents("125")).toBe(12500);
    expect(dollarsToCents("125.50")).toBe(12550);
    expect(dollarsToCents("0.99")).toBe(99);
  });
});

describe("centsToDollarsString", () => {
  it("formats cents for form inputs", () => {
    expect(centsToDollarsString(12550)).toBe("125.50");
  });
});
