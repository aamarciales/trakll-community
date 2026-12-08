import type {
  Activity,
  ActivityCreate,
  ActivityUpdate,
  ActivityEntry,
  ActivityEntryCreate,
  ActivityEntryUpdate,
  ActivityEntryWithActivity,
  ActivityTimerStart,
  GoalsSummary,
} from "@timeflow/shared";
import type { Api } from "../../lib/api-client";

export function listActivities(api: Api) {
  return api.get<Activity[]>("/activities");
}

export function createActivity(api: Api, body: ActivityCreate) {
  return api.post<Activity>("/activities", body);
}

export function updateActivity(api: Api, id: string, body: ActivityUpdate) {
  return api.patch<Activity>(`/activities/${id}`, body);
}

export function archiveActivity(api: Api, id: string) {
  return api.del<void>(`/activities/${id}`);
}

export function getRunningActivityEntry(api: Api) {
  return api.get<ActivityEntryWithActivity | null>("/activity-entries/running");
}

export function listActivityEntries(api: Api, from?: number, to?: number) {
  const params = new URLSearchParams();
  if (from != null) params.set("from", String(from));
  if (to != null) params.set("to", String(to));
  const q = params.toString();
  return api.get<ActivityEntryWithActivity[]>(
    `/activity-entries${q ? `?${q}` : ""}`,
  );
}

export function startActivityTimer(api: Api, body: ActivityTimerStart) {
  return api.post<ActivityEntry>("/activity-entries/start", body);
}

export function stopActivityTimer(api: Api, id: string) {
  return api.post<ActivityEntry>(`/activity-entries/${id}/stop`, {});
}

export function pauseActivityTimer(api: Api, id: string) {
  return api.post<ActivityEntry>(`/activity-entries/${id}/pause`, {});
}

export function resumeActivityTimer(api: Api, id: string) {
  return api.post<ActivityEntry>(`/activity-entries/${id}/resume`, {});
}

export function createActivityEntry(api: Api, body: ActivityEntryCreate) {
  return api.post<ActivityEntry>("/activity-entries", body);
}

export function updateActivityEntry(
  api: Api,
  id: string,
  body: ActivityEntryUpdate,
) {
  return api.patch<ActivityEntry>(`/activity-entries/${id}`, body);
}

export function deleteActivityEntry(api: Api, id: string) {
  return api.del<void>(`/activity-entries/${id}`);
}

export function getGoalsSummary(api: Api, timeZone: string) {
  return api.get<GoalsSummary>(
    `/goals/summary?${new URLSearchParams({ timeZone })}`,
  );
}
