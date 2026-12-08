import type {
  CurrencyAmount,
  ProjectWithClient,
  TimeEntry,
} from "@timeflow/shared";
import { amountCents } from "./money";

export function projectAmountsByCurrency(
  projects: ProjectWithClient[],
  amounts: Map<string, number>,
): CurrencyAmount[] {
  const totals = new Map<string, number>();
  for (const project of projects) {
    const cents = amounts.get(project.id);
    if (cents == null) continue;
    const currency = project.clientCurrency;
    totals.set(currency, (totals.get(currency) ?? 0) + cents);
  }
  return [...totals]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, cents]) => ({ currency, cents }));
}

export function hoursByProject(entries: TimeEntry[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const e of entries) {
    if (!e.projectId || e.endedAt == null) continue;
    const sec = Math.floor((e.endedAt - e.startedAt) / 1000);
    map.set(e.projectId, (map.get(e.projectId) ?? 0) + sec);
  }
  return map;
}

export function earnedCentsByProject(
  entries: TimeEntry[],
): Map<string, number> {
  const map = new Map<string, number>();
  for (const e of entries) {
    if (
      !e.projectId ||
      !e.billable ||
      e.endedAt == null ||
      e.hourlyRateCents == null
    )
      continue;
    const sec = Math.floor((e.endedAt - e.startedAt) / 1000);
    map.set(
      e.projectId,
      (map.get(e.projectId) ?? 0) + amountCents(sec, e.hourlyRateCents),
    );
  }
  return map;
}

export function unbilledCentsByProject(
  entries: TimeEntry[],
): Map<string, number> {
  const map = new Map<string, number>();
  for (const e of entries) {
    if (
      !e.projectId ||
      !e.billable ||
      e.invoicedAt != null ||
      e.endedAt == null ||
      e.hourlyRateCents == null
    )
      continue;
    const sec = Math.floor((e.endedAt - e.startedAt) / 1000);
    map.set(
      e.projectId,
      (map.get(e.projectId) ?? 0) + amountCents(sec, e.hourlyRateCents),
    );
  }
  return map;
}

/** Work value uses each completed session's saved rate, never the project's current rate. */
export function workByProject(entries: TimeEntry[]) {
  const map = new Map<
    string,
    {
      seconds: number;
      billableCents: number;
      unbilledCents: number;
      unbilledSeconds: number;
    }
  >();
  for (const entry of entries) {
    if (!entry.projectId || entry.endedAt == null) continue;
    const stats = map.get(entry.projectId) ?? {
      seconds: 0,
      billableCents: 0,
      unbilledCents: 0,
      unbilledSeconds: 0,
    };
    const seconds = Math.max(
      0,
      Math.floor((entry.endedAt - entry.startedAt) / 1000),
    );
    stats.seconds += seconds;
    if (entry.billable && entry.hourlyRateCents != null) {
      const cents = amountCents(seconds, entry.hourlyRateCents);
      stats.billableCents += cents;
      if (entry.invoicedAt == null) {
        stats.unbilledCents += cents;
        stats.unbilledSeconds += seconds;
      }
    }
    map.set(entry.projectId, stats);
  }
  return map;
}
