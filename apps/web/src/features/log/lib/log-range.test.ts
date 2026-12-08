import { describe, expect, it } from "vitest";
import {
  defaultLogRange,
  logRangeBounds,
  logRangeFromParams,
  logRangeToParams,
  parseLocalDateKey,
  type LogRange,
} from "./log-range";
import { entriesInWorkPeriod } from "../../../lib/work-period";
import { timeEntrySchema } from "@timeflow/shared";

describe("parseLocalDateKey", () => {
  it("keeps the civil date instead of shifting via UTC midnight", () => {
    const local = parseLocalDateKey("2026-08-31");
    expect(local.getFullYear()).toBe(2026);
    expect(local.getMonth()).toBe(7);
    expect(local.getDate()).toBe(31);

    const utcParsed = new Date("2026-08-31");
    // In UTC-west timezones this lands on the previous local day.
    if (new Date().getTimezoneOffset() > 0) {
      expect(utcParsed.getDate()).not.toBe(31);
    }
  });
});

describe("logRangeBounds", () => {
  it("bounds a day to local midnight of that calendar date", () => {
    const { from, to } = logRangeBounds({ kind: "day", date: "2026-08-31" });
    const start = parseLocalDateKey("2026-08-31").getTime();
    expect(from).toBe(start);
    expect(to).toBeGreaterThan(start);
    expect(new Date(from!).getDate()).toBe(31);
    expect(new Date(to!).getDate()).toBe(31);
  });
});

describe("log range links", () => {
  it("round-trips every range while preserving work filters and the selected tab", () => {
    const ranges: LogRange[] = [
      { kind: "day", date: "2026-09-16" },
      { kind: "week", date: "2026-09-14" },
      { kind: "month", year: 2026, month: 9 },
      { kind: "year", year: 2025 },
      { kind: "range", from: "2026-09-16", to: "2026-08-31" },
      { kind: "all" },
    ];
    let params = new URLSearchParams("project=p1&client=c1&tab=personal");
    for (const range of ranges) {
      params = logRangeToParams(range, params);
      expect(logRangeFromParams(params)).toEqual(range);
      expect(params.get("project")).toBe("p1");
      expect(params.get("client")).toBe("c1");
      expect(params.get("tab")).toBe("personal");
    }
  });
  it("rejects invalid URL dates instead of overflowing into another month", () => {
    for (const query of [
      "period=2026-13",
      "period=0026-09",
      "range=day&date=2026-02-30",
      "range=year&year=NaN",
      "range=range&from=bad&to=2026-09-16",
    ]) {
      expect(logRangeFromParams(new URLSearchParams(query))).toEqual(
        defaultLogRange(),
      );
    }
  });
  it("opens the complete project month with the same boundaries, including more than four sessions", () => {
    const period = "2026-09";
    const { from, to } = logRangeBounds(
      logRangeFromParams(new URLSearchParams({ period })),
    );
    const entries = [
      new Date(2026, 7, 31, 23, 59).getTime(),
      ...Array.from({ length: 8 }, (_, i) =>
        new Date(2026, 8, i + 1).getTime(),
      ),
      new Date(2026, 9, 1).getTime(),
    ].map((at) =>
      timeEntrySchema.parse({
        id: String(at),
        ownerUserId: "owner",
        projectId: "p1",
        description: "Work",
        startedAt: at,
        endedAt: at + 1000,
        pausedAt: null,
        hourlyRateCents: 1200,
        billable: true,
        invoicedAt: null,
        createdAt: at,
        updatedAt: at,
      }),
    );
    const monthEntries = entriesInWorkPeriod(entries, period);
    expect(monthEntries).toHaveLength(8);
    expect(
      entries.filter(
        (entry) => entry.startedAt >= from! && entry.startedAt <= to!,
      ),
    ).toEqual(monthEntries);
  });
});
