import { describe, expect, it } from "vitest";
import { projectWithClientSchema, timeEntrySchema } from "@timeflow/shared";
import {
  workByProject,
  earnedCentsByProject,
  hoursByProject,
  projectAmountsByCurrency,
  unbilledCentsByProject,
} from "./project-stats";

function entry(
  projectId: string,
  startedAt: number,
  hours: number,
  invoicedAt: number | null = null,
) {
  return timeEntrySchema.parse({
    id: `${projectId}-${startedAt}`,
    ownerUserId: "owner",
    projectId,
    description: "Work",
    startedAt,
    endedAt: startedAt + hours * 3600_000,
    pausedAt: null,
    billable: true,
    hourlyRateCents: 5000,
    invoicedAt,
    createdAt: startedAt,
    updatedAt: startedAt,
  });
}

describe("project history totals", () => {
  it("keeps older time in lifetime budget and unbilled totals", () => {
    const entries = [
      entry("a", Date.UTC(2025, 0, 1), 8),
      entry("a", Date.UTC(2026, 8, 1), 2),
    ];
    expect(hoursByProject(entries).get("a")).toBe(10 * 3600);
    expect(unbilledCentsByProject(entries).get("a")).toBe(50_000);
    expect(earnedCentsByProject(entries).get("a")).toBe(50_000);
  });

  it("excludes invoiced time from unbilled while retaining it in budget usage", () => {
    const entries = [entry("a", 0, 8, 1), entry("a", 86400_000, 2)];
    expect(hoursByProject(entries).get("a")).toBe(10 * 3600);
    expect(unbilledCentsByProject(entries).get("a")).toBe(10_000);
  });

  it("separates amounts by each project's client currency", () => {
    const projects = ["USD", "COP"].map((currency, index) =>
      projectWithClientSchema.parse({
        id: String(index),
        ownerUserId: "owner",
        clientId: String(index),
        clientName: "Client",
        clientCurrency: currency,
        name: "Project",
        color: "#123456",
        hourlyRateCents: 5000,
        archivedAt: null,
        createdAt: 0,
        updatedAt: 0,
      }),
    );
    expect(
      projectAmountsByCurrency(
        projects,
        new Map([
          ["0", 5000],
          ["1", 100_000],
        ]),
      ),
    ).toEqual([
      { currency: "COP", cents: 100_000 },
      { currency: "USD", cents: 5000 },
    ]);
  });
});

describe("project work breakdown", () => {
  it("reconciles session value with invoiced and unbilled work using saved rates", () => {
    const rows = [
      entry("a", 0, 1),
      { ...entry("a", 3600_000, 2, 1), hourlyRateCents: 1200 },
      { ...entry("a", 4 * 3600_000, 1), billable: false },
      { ...entry("a", 5 * 3600_000, 1), endedAt: null },
    ];
    expect(workByProject(rows).get("a")).toEqual({
      seconds: 4 * 3600,
      billableCents: 7400,
      unbilledCents: 5000,
      unbilledSeconds: 3600,
    });
  });
  it("rounds each session once and retains zero-rate billable hours", () => {
    const rows = [
      entry("a", 0, 1 / 3600),
      entry("a", 1000, 1 / 3600),
      { ...entry("a", 2000, 1), hourlyRateCents: 0 },
      { ...entry("b", 0, 1), hourlyRateCents: null },
    ];
    expect(workByProject(rows).get("a")).toEqual({
      seconds: 3602,
      billableCents: 2,
      unbilledCents: 2,
      unbilledSeconds: 3602,
    });
    expect(workByProject(rows).get("b")?.unbilledSeconds).toBe(0);
  });
});
