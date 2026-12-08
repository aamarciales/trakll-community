import { describe, expect, it } from "vitest";
import { parseCivilDateKey, zonedDayKey, zonedYearMonth } from "./civil-time";

describe("civil time", () => {
  // 31 Aug 2026 23:19 Colombia (UTC-5) = 1 Sep 04:19 UTC
  const bogotaEvening = Date.UTC(2026, 8, 1, 4, 19, 0);

  it("keeps an Aug 31 Bogota evening out of September UTC", () => {
    expect(zonedDayKey(bogotaEvening, "America/Bogota")).toBe("2026-08-31");
    expect(zonedYearMonth(bogotaEvening, "America/Bogota")).toEqual({
      year: 2026,
      month: 8,
    });
    expect(zonedDayKey(bogotaEvening, "UTC")).toBe("2026-09-01");
  });

  it("splits a date key without parsing it as UTC midnight", () => {
    expect(parseCivilDateKey("2026-08-31")).toEqual({
      year: 2026,
      month: 8,
      day: 31,
    });
  });
});
