import { describe, expect, it } from "vitest";
import { proportionalFxAmounts } from "./split-amounts";

describe("proportionalFxAmounts", () => {
  it("splits FX equivalents by amount ratio", () => {
    expect(
      proportionalFxAmounts(100, 300, 75, 300_000),
    ).toEqual({ amountInBase: 25, amountInSecondary: 100_000 });
  });
});
