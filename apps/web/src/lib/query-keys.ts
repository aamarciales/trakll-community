export const queryKeys = {
  clients: ["clients"] as const,
  projects: ["projects"] as const,
  runningEntry: ["time-entries", "running"] as const,
  recentProjects: ["time-entries", "recent-projects"] as const,
  timeEntryLists: ["time-entries", "list"] as const,
  timeEntries: (from?: number, to?: number) =>
    ["time-entries", "list", from, to] as const,
  invoices: ["invoices"] as const,
  invoice: (id: string) => ["invoices", id] as const,
  billableLists: ["invoices", "billable"] as const,
  billableTime: (clientId: string, from: number, to: number) =>
    ["invoices", "billable", clientId, from, to] as const,
  billableMonths: (clientId: string, timeZone: string) =>
    ["invoices", "billable-months", clientId, timeZone] as const,
  billableGroups: (
    clientId: string,
    year: number,
    month: number,
    timeZone: string,
  ) =>
    ["invoices", "billable-groups", clientId, year, month, timeZone] as const,
  dashboardSummary: ["dashboard", "summary"] as const,
  dashboardSummaryForZone: (timeZone: string) =>
    ["dashboard", "summary", timeZone] as const,
  activities: ["activities"] as const,
  runningActivityEntry: ["activity-entries", "running"] as const,
  activityEntryLists: ["activity-entries", "list"] as const,
  activityEntries: (from?: number, to?: number) =>
    ["activity-entries", "list", from, to] as const,
  goalsSummaries: ["goals", "summary"] as const,
  goalsSummary: (timeZone: string) => ["goals", "summary", timeZone] as const,
  settings: ["settings"] as const,
  syncOutbox: ["sync-outbox"] as const,
};
