import type {
  CurrencyAmount,
  ProjectWithClient,
  TimeEntry,
} from "@timeflow/shared";
import { amountCents } from "../../../lib/money";

export const UNASSIGNED_PROJECT = "unassigned";

export function filterLogEntries(
  entries: TimeEntry[],
  projects: Pick<ProjectWithClient, "id" | "clientId">[],
  filters: { clientId: string; projectId: string },
): TimeEntry[] {
  const projectById = new Map(projects.map((project) => [project.id, project]));
  return entries.filter((entry) => {
    if (entry.endedAt == null) return false;
    if (filters.projectId === UNASSIGNED_PROJECT) {
      if (entry.projectId != null) return false;
    } else if (filters.projectId && entry.projectId !== filters.projectId) {
      return false;
    }
    return (
      !filters.clientId ||
      (entry.projectId != null &&
        projectById.get(entry.projectId)?.clientId === filters.clientId)
    );
  });
}

export function logAmountsByCurrency(
  entries: TimeEntry[],
  projectById: ReadonlyMap<string, Pick<ProjectWithClient, "clientCurrency">>,
): CurrencyAmount[] {
  const totals = new Map<string, number>();
  for (const entry of entries) {
    if (
      entry.endedAt == null ||
      !entry.billable ||
      entry.hourlyRateCents == null
    )
      continue;
    const currency =
      (entry.projectId && projectById.get(entry.projectId)?.clientCurrency) ||
      "USD";
    const seconds = Math.max(
      0,
      Math.floor((entry.endedAt - entry.startedAt) / 1000),
    );
    totals.set(
      currency,
      (totals.get(currency) ?? 0) + amountCents(seconds, entry.hourlyRateCents),
    );
  }
  return [...totals]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, cents]) => ({ currency, cents }));
}
