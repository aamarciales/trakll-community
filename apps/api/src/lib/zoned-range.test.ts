import { describe, expect, it } from "vitest";
import { rollingCivilDays, zonedDayBounds } from "./zoned-range";

describe("zoned ranges", () => {
  // 31 Aug 2026 23:19 Colombia (UTC-5) = 1 Sep 04:19 UTC
  const bogotaEvening = Date.UTC(2026, 8, 1, 4, 19, 0);

  it("labels the Bogota evening as August 31, not September 1 UTC", () => {
    expect(zonedDayBounds(bogotaEvening, "America/Bogota").date).toBe(
      "2026-08-31",
    );
    expect(zonedDayBounds(bogotaEvening, "UTC").date).toBe("2026-09-01");
  });

  it("starts the rolling chart on a civil day in the user's zone", () => {
    const days = rollingCivilDays(bogotaEvening, "America/Bogota", 7);
    expect(days).toHaveLength(7);
    expect(days[6]?.date).toBe("2026-08-31");
    expect(days[0]?.date).toBe("2026-08-25");
    expect(bogotaEvening).toBeGreaterThanOrEqual(days[6]!.fromMs);
    expect(bogotaEvening).toBeLessThanOrEqual(days[6]!.toMs);
  });
});
