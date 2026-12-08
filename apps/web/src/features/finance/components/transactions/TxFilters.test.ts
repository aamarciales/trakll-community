import { afterEach, describe, expect, it, vi } from "vitest";
import { periodToDates } from "./TxFilters";

afterEach(() => vi.useRealTimers());

describe("Finance transaction date filters", () => {
  it("normalizes prior-month bounds across January's year boundary", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 15, 12));
    expect(periodToDates("last-month")).toEqual({
      start: "2025-12-01",
      end: "2025-12-31",
    });
    expect(periodToDates("last-3-months")).toEqual({
      start: "2025-11-01",
      end: "2026-01-31",
    });
  });
});
