import { describe, expect, it } from "vitest";
import { timeEntrySchema } from "@timeflow/shared";
import {
  filterLogEntries,
  logAmountsByCurrency,
  UNASSIGNED_PROJECT,
} from "./log-filters";

function entry(id: string, projectId: string | null, overrides = {}) {
  return timeEntrySchema.parse({
    id,
    projectId,
    ownerUserId: "owner",
    description: "Work",
    startedAt: 0,
    endedAt: 3600000,
    pausedAt: null,
    hourlyRateCents: 1234,
    billable: true,
    invoicedAt: null,
    createdAt: 0,
    updatedAt: 0,
    ...overrides,
  });
}
const projects = [
  { id: "p1", clientId: "c1" },
  { id: "p2", clientId: "c1" },
  { id: "p3", clientId: "c2" },
];
const entries = [
  entry("1", "p1"),
  entry("2", "p2"),
  entry("3", "p3"),
  entry("4", null),
  entry("5", "unknown"),
  entry("running", "p1", { endedAt: null }),
];

describe("work log filters", () => {
  it("includes all completed sessions without hiding unassigned or unknown projects", () => {
    expect(
      filterLogEntries(entries, projects, { clientId: "", projectId: "" }).map(
        (e) => e.id,
      ),
    ).toEqual(["1", "2", "3", "4", "5"]);
  });
  it("intersects client and project filters rather than combining them", () => {
    expect(
      filterLogEntries(entries, projects, {
        clientId: "c1",
        projectId: "",
      }).map((e) => e.id),
    ).toEqual(["1", "2"]);
    expect(
      filterLogEntries(entries, projects, {
        clientId: "c1",
        projectId: "p2",
      }).map((e) => e.id),
    ).toEqual(["2"]);
    expect(
      filterLogEntries(entries, projects, { clientId: "c2", projectId: "p2" }),
    ).toEqual([]);
    expect(
      filterLogEntries(entries, projects, {
        clientId: "",
        projectId: "p3",
      }).map((e) => e.id),
    ).toEqual(["3"]);
  });
  it("does not confuse a missing project with an explicitly unassigned entry", () => {
    expect(
      filterLogEntries(entries, projects, {
        clientId: "",
        projectId: UNASSIGNED_PROJECT,
      }).map((e) => e.id),
    ).toEqual(["4"]);
    expect(
      filterLogEntries(entries, projects, {
        clientId: "c1",
        projectId: UNASSIGNED_PROJECT,
      }),
    ).toEqual([]);
  });
});

describe("filtered day amounts", () => {
  it("keeps currencies separate and sums rounded session values at their saved rates", () => {
    const values = [
      entry("a", "p1", { endedAt: 1500, hourlyRateCents: 1200 }),
      entry("b", "p1", { endedAt: 1500, hourlyRateCents: 1200 }),
      entry("c", "p1", { hourlyRateCents: 2500 }),
      entry("d", "p2", { endedAt: 1800000, hourlyRateCents: 12345 }),
      entry("e", "p2", { billable: false }),
      entry("f", "p2", { endedAt: null }),
    ];
    expect(
      logAmountsByCurrency(
        values,
        new Map([
          ["p1", { clientCurrency: "USD" }],
          ["p2", { clientCurrency: "EUR" }],
        ]),
      ),
    ).toEqual([
      { currency: "EUR", cents: 6173 },
      { currency: "USD", cents: 2500 },
    ]);
  });
});
