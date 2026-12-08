import { describe, expect, it } from "vitest";
import {
  isValidTimeZone,
  monthBoundsMs,
  monthKeyFromStartedAt,
} from "./billable-time";

describe("billable month calendar", () => {
  it("treats an Aug 31 evening Bogota session as August, not September UTC", () => {
    // 31 Aug 2026 23:19 Colombia (UTC-5) = 1 Sep 04:19 UTC
    const startedAt = Date.UTC(2026, 8, 1, 4, 19, 0);
    expect(monthKeyFromStartedAt(startedAt, "America/Bogota")).toEqual({
      year: 2026,
      month: 8,
    });
    expect(monthKeyFromStartedAt(startedAt, "UTC")).toEqual({
      year: 2026,
      month: 9,
    });
  });

  it("bounds August 2026 in America/Bogota to local midnight, not UTC midnight", () => {
    const { fromMs, toMs } = monthBoundsMs(2026, 8, "America/Bogota");
    expect(fromMs).toBe(Date.UTC(2026, 7, 1, 5, 0, 0, 0));
    expect(toMs).toBe(Date.UTC(2026, 8, 1, 5, 0, 0, 0) - 1);
    expect(fromMs <= Date.UTC(2026, 8, 1, 4, 19, 0)).toBe(true);
    expect(Date.UTC(2026, 8, 1, 4, 19, 0) <= toMs).toBe(true);
  });

  it("rejects unknown time zones", () => {
    expect(isValidTimeZone("America/Bogota")).toBe(true);
    expect(isValidTimeZone("Not/AZone")).toBe(false);
  });
});
