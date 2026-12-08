import { describe, expect, it } from "vitest";
import { timeEntrySchema } from "@timeflow/shared";
import { entriesInWorkPeriod, validWorkPeriod } from "./work-period";

function entry(at: number) {
  return timeEntrySchema.parse({
    id: String(at),
    ownerUserId: "owner",
    projectId: "p",
    description: "Work",
    startedAt: at,
    endedAt: at + 1000,
    pausedAt: null,
    hourlyRateCents: 1000,
    billable: true,
    invoicedAt: null,
    createdAt: at,
    updatedAt: at,
  });
}

describe("work period", () => {
  it("uses local calendar month boundaries and excludes the next month", () => {
    const from = new Date(2026, 8, 1).getTime();
    const until = new Date(2026, 9, 1).getTime();
    const entries = [
      entry(from - 1),
      entry(from),
      entry(until - 1),
      entry(until),
    ];
    expect(
      entriesInWorkPeriod(entries, "2026-09").map((e) => e.startedAt),
    ).toEqual([from, until - 1]);
    expect(entriesInWorkPeriod(entries, "all")).toEqual(entries);
  });
  it("rejects malformed URL periods without changing the default month", () => {
    const now = new Date(2026, 0, 15);
    for (const period of [null, "", "2026-00", "2026-13", "bad", "0026-01"])
      expect(validWorkPeriod(period, now)).toBe("2026-01");
    expect(validWorkPeriod("2025-12", now)).toBe("2025-12");
    expect(validWorkPeriod("all", now)).toBe("all");
  });
});
