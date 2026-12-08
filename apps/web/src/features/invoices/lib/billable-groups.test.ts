import { describe, expect, it } from "vitest";
import type {
  BillableGroupEntry,
  BillableMonthGroupsResponse,
} from "@timeflow/shared";
import {
  mergeBillableMonthGroups,
  monthKey,
  parseMonthKey,
} from "./billable-groups";

function entry(
  id: string,
  startedAt: number,
  amountCents: number,
): BillableGroupEntry {
  return {
    timeEntryId: id,
    description: "Session",
    startedAt,
    endedAt: startedAt + 3_600_000,
    quantitySeconds: 3600,
    unitRateCents: amountCents,
    amountCents,
  };
}

function response(
  groups: BillableMonthGroupsResponse["groups"],
  already?: Partial<BillableMonthGroupsResponse["alreadyInvoiced"]>,
): BillableMonthGroupsResponse {
  return {
    groups,
    alreadyInvoiced: {
      entryCount: 0,
      totalSeconds: 0,
      totalCents: 0,
      ...already,
    },
  };
}

describe("monthKey", () => {
  it("round-trips year and month", () => {
    expect(monthKey(2026, 8)).toBe("2026-8");
    expect(parseMonthKey("2026-8")).toEqual({ year: 2026, month: 8 });
    expect(parseMonthKey("nope")).toBeNull();
  });
});

describe("mergeBillableMonthGroups", () => {
  it("combines the same project across months and sorts sessions newest first", () => {
    const august = response([
      {
        projectId: "p1",
        projectName: "Designstream",
        totalSeconds: 3600,
        totalCents: 10_000,
        entryCount: 1,
        entries: [entry("a", 1_000, 10_000)],
      },
    ]);
    const september = response([
      {
        projectId: "p1",
        projectName: "Designstream",
        totalSeconds: 7200,
        totalCents: 20_000,
        entryCount: 1,
        entries: [entry("b", 2_000, 20_000)],
      },
    ]);

    const merged = mergeBillableMonthGroups([august, september]);
    expect(merged.groups).toHaveLength(1);
    const group = merged.groups[0]!;
    expect(group.entryCount).toBe(2);
    expect(group.totalSeconds).toBe(10_800);
    expect(group.totalCents).toBe(30_000);
    expect(group.entries.map((e) => e.timeEntryId)).toEqual(["b", "a"]);
  });

  it("keeps distinct projects and sums already-invoiced notes", () => {
    const merged = mergeBillableMonthGroups([
      response(
        [
          {
            projectId: "p1",
            projectName: "A",
            totalSeconds: 3600,
            totalCents: 100,
            entryCount: 1,
            entries: [entry("a", 1, 100)],
          },
        ],
        { entryCount: 2, totalSeconds: 100, totalCents: 50 },
      ),
      response(
        [
          {
            projectId: "p2",
            projectName: "B",
            totalSeconds: 1800,
            totalCents: 40,
            entryCount: 1,
            entries: [entry("b", 2, 40)],
          },
        ],
        { entryCount: 1, totalSeconds: 50, totalCents: 25 },
      ),
    ]);

    expect(merged.groups.map((g) => g.projectName)).toEqual(["A", "B"]);
    expect(merged.alreadyInvoiced).toEqual({
      entryCount: 3,
      totalSeconds: 150,
      totalCents: 75,
    });
  });

  it("returns empty groups when nothing is selected", () => {
    expect(mergeBillableMonthGroups([])).toEqual({
      groups: [],
      alreadyInvoiced: { entryCount: 0, totalSeconds: 0, totalCents: 0 },
    });
  });
});
