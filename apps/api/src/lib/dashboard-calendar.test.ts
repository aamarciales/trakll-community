import { describe, expect, it } from "vitest";
import { dashboardCalendar } from "./dashboard-calendar";

describe("dashboard calendar boundaries", () => {
  it("returns Monday through Sunday and keeps late Colombian work on its civil date", () => {
    const { weekDays } = dashboardCalendar(
      Date.parse("2026-09-06T03:00:00Z"),
      "America/Bogota",
    );
    expect(weekDays.map((day) => day.date)).toEqual([
      "2026-08-31",
      "2026-09-01",
      "2026-09-02",
      "2026-09-03",
      "2026-09-04",
      "2026-09-05",
      "2026-09-06",
    ]);
    const saturday = weekDays[5]!;
    expect(saturday.fromMs).toBe(Date.parse("2026-09-05T05:00:00Z"));
    expect(saturday.toMs).toBe(Date.parse("2026-09-06T05:00:00Z") - 1);
  });

  it("uses zoned month boundaries around year rollover", () => {
    const { months } = dashboardCalendar(
      Date.parse("2026-01-01T03:00:00Z"),
      "America/Bogota",
    );
    expect(months[5]!.month).toBe("2025-12");
    expect(months[5]!.toMs).toBe(Date.parse("2026-01-01T05:00:00Z") - 1);
  });

  it("uses the actual 23-hour DST day without shifting adjacent days", () => {
    const { weekDays } = dashboardCalendar(
      Date.parse("2026-03-08T18:00:00Z"),
      "America/New_York",
    );
    const sunday = weekDays[6]!;
    expect(sunday.toMs - sunday.fromMs + 1).toBe(23 * 3600_000);
    expect(weekDays[5]!.toMs + 1).toBe(sunday.fromMs);
  });
});
