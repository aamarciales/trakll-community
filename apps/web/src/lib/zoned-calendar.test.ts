import { describe, expect, it } from "vitest";
import {
  formatZonedDay,
  formatZonedTime,
  zonedDayKey,
  zonedYearMonth,
} from "./zoned-calendar";

describe("zoned calendar", () => {
  // 31 Aug 2026 23:19 Colombia (UTC-5) = 1 Sep 04:19 UTC
  const bogotaEvening = Date.UTC(2026, 8, 1, 4, 19, 0);

  it("keeps an Aug 31 Bogota evening in August, not September UTC", () => {
    expect(zonedDayKey(bogotaEvening, "America/Bogota")).toBe("2026-08-31");
    expect(zonedYearMonth(bogotaEvening, "America/Bogota")).toEqual({
      year: 2026,
      month: 8,
    });
    expect(formatZonedDay(bogotaEvening, "America/Bogota", "en-US")).toBe(
      "Aug 31",
    );
    expect(formatZonedTime(bogotaEvening, "America/Bogota")).toBe("23:19");
  });

  it("uses UTC calendar when the zone is UTC", () => {
    expect(zonedDayKey(bogotaEvening, "UTC")).toBe("2026-09-01");
    expect(formatZonedTime(bogotaEvening, "UTC")).toBe("04:19");
  });
});
