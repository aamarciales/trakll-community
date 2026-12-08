/** Prefill values when creating an entry (e.g. duplicate). */
export type TimeEntryDraft = {
  description: string;
  projectId: string | null;
  startedAt: number;
  endedAt: number;
  billable: boolean;
};
