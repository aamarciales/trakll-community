import { describe, it, expect } from "vitest";
import {
  distributeTitheSchema,
  titheAllocationUsdCents,
} from "./finance-tithe";

describe("tithe distribution", () => {
  it("rejects duplicate commitments, fractional cents and negative allocations", () => {
    for (const allocations of [
      [
        { commitmentId: 1, amountCents: 100 },
        { commitmentId: 1, amountCents: 200 },
      ],
      [{ commitmentId: 1, amountCents: 1.5 }],
      [{ commitmentId: 1, amountCents: -1 }],
    ]) {
      expect(
        distributeTitheSchema.safeParse({
          transactionId: 1,
          expectedAllocatedCents: 0,
          allocations,
        }).success,
      ).toBe(false);
    }
  });
  it("conserves the converted total across repeated distributions", () => {
    expect(titheAllocationUsdCents([100, 100, 100], 300, 100)).toEqual([
      33, 34, 33,
    ]);
    expect(titheAllocationUsdCents([100, 100], 300, 100, 100, 33)).toEqual([
      34, 33,
    ]);
  });
  it("uses the original recorded ratio for COP amounts", () => {
    const parts = titheAllocationUsdCents(
      [23253400, 15866500],
      39119900,
      12617,
    );
    expect(parts.reduce((sum, n) => sum + n, 0)).toBe(12617);
    expect(parts.every(Number.isInteger)).toBe(true);
  });
});
