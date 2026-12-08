import type {
  BillableMonthGroupsResponse,
  BillableProjectGroup,
} from "@timeflow/shared";

export function monthKey(year: number, month: number): string {
  return `${year}-${month}`;
}

export function parseMonthKey(
  key: string,
): { year: number; month: number } | null {
  const [yearRaw, monthRaw] = key.split("-");
  const year = Number(yearRaw);
  const month = Number(monthRaw);
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12
  ) {
    return null;
  }
  return { year, month };
}

function groupKey(group: BillableProjectGroup): string {
  return group.projectId ?? "__none__";
}

/** Merge per-month group responses so one invoice can span several months. */
export function mergeBillableMonthGroups(
  responses: BillableMonthGroupsResponse[],
): BillableMonthGroupsResponse {
  const groupMap = new Map<string, BillableProjectGroup>();
  const alreadyInvoiced = {
    entryCount: 0,
    totalSeconds: 0,
    totalCents: 0,
  };

  for (const res of responses) {
    alreadyInvoiced.entryCount += res.alreadyInvoiced.entryCount;
    alreadyInvoiced.totalSeconds += res.alreadyInvoiced.totalSeconds;
    alreadyInvoiced.totalCents += res.alreadyInvoiced.totalCents;

    for (const group of res.groups) {
      const key = groupKey(group);
      const existing = groupMap.get(key);
      if (!existing) {
        groupMap.set(key, {
          ...group,
          entries: [...group.entries],
        });
        continue;
      }
      existing.entries.push(...group.entries);
      existing.totalSeconds += group.totalSeconds;
      existing.totalCents += group.totalCents;
      existing.entryCount += group.entryCount;
    }
  }

  const groups = [...groupMap.values()].map((group) => ({
    ...group,
    entries: [...group.entries].sort((a, b) => b.startedAt - a.startedAt),
  }));

  return { groups, alreadyInvoiced };
}
