import { startOfDay, startOfWeek, endOfDay, subDays } from "date-fns";
import type { Invoice, TimeEntry } from "@timeflow/shared";
import { amountCents } from "./money";

const DEFAULT_DAILY_GOAL_SECONDS = 6 * 3600;

export function todayRange(): { from: number; to: number } {
  const now = new Date();
  return { from: startOfDay(now).getTime(), to: endOfDay(now).getTime() };
}

export function weekRange(): { from: number; to: number } {
  const now = new Date();
  return {
    from: startOfWeek(now, { weekStartsOn: 1 }).getTime(),
    to: endOfDay(now).getTime(),
  };
}

export function sumEntrySeconds(
  entries: TimeEntry[],
  from: number,
  to: number,
): number {
  return entries.reduce((acc, e) => {
    if (e.endedAt == null) return acc;
    if (e.startedAt < from || e.startedAt > to) return acc;
    return acc + Math.floor((e.endedAt - e.startedAt) / 1000);
  }, 0);
}

export function todayBillableCents(
  entries: TimeEntry[],
  from: number,
  to: number,
): number {
  return entries.reduce((acc, e) => {
    if (!e.billable || e.endedAt == null || e.hourlyRateCents == null)
      return acc;
    if (e.startedAt < from || e.startedAt > to) return acc;
    const seconds = Math.floor((e.endedAt - e.startedAt) / 1000);
    return acc + amountCents(seconds, e.hourlyRateCents);
  }, 0);
}

export function receivableInvoices(invoices: Invoice[]): Invoice[] {
  return invoices.filter((i) => i.status === "sent");
}

export function sumReceivableCents(invoices: Invoice[]): number {
  return receivableInvoices(invoices).reduce((acc, i) => acc + i.totalCents, 0);
}

export function yesterdayBillableCents(entries: TimeEntry[]): number {
  const now = new Date();
  const yStart = startOfDay(subDays(now, 1)).getTime();
  const yEnd = endOfDay(subDays(now, 1)).getTime();
  return todayBillableCents(entries, yStart, yEnd);
}

export { DEFAULT_DAILY_GOAL_SECONDS };
