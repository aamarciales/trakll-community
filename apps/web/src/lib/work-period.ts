import { format } from "date-fns";
import type { TimeEntry } from "@timeflow/shared";

export function currentWorkMonth(now = new Date()): string {
  return format(now, "yyyy-MM");
}

export function validWorkPeriod(
  value: string | null,
  now = new Date(),
): string {
  return value === "all" ||
    (value != null &&
      /^\d{4}-(0[1-9]|1[0-2])$/.test(value) &&
      Number(value.slice(0, 4)) >= 1000)
    ? value
    : currentWorkMonth(now);
}

/** Use the session's local start date, matching the invoice builder's month buckets. */
export function entriesInWorkPeriod(
  entries: TimeEntry[],
  period: string,
): TimeEntry[] {
  if (period === "all") return entries;
  const [year, month] = period.split("-").map(Number);
  const from = new Date(year!, month! - 1, 1).getTime();
  const until = new Date(year!, month!, 1).getTime();
  return entries.filter(
    (entry) => entry.startedAt >= from && entry.startedAt < until,
  );
}
