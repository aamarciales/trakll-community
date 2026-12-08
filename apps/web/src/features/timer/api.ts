import type {
  RecentProject,
  TimeEntry,
  TimeEntryCreate,
  TimeEntryUpdate,
  TimerStart,
} from "@timeflow/shared";
import type { Api } from "../../lib/api-client";

export function getRunningEntry(api: Api) {
  return api.get<TimeEntry | null>("/time-entries/running");
}

export function listTimeEntries(api: Api, from?: number, to?: number) {
  const params = new URLSearchParams();
  if (from != null) params.set("from", String(from));
  if (to != null) params.set("to", String(to));
  const qs = params.toString();
  return api.get<TimeEntry[]>(`/time-entries${qs ? `?${qs}` : ""}`);
}

export function listRecentProjects(api: Api) {
  return api.get<RecentProject[]>("/time-entries/recent-projects");
}

export function startTimer(api: Api, body: TimerStart) {
  return api.post<TimeEntry>("/time-entries/start", body);
}

export function stopTimer(api: Api, id: string) {
  return api.post<TimeEntry>(`/time-entries/${id}/stop`);
}

export function pauseTimer(api: Api, id: string) {
  return api.post<TimeEntry>(`/time-entries/${id}/pause`);
}

export function resumeTimer(api: Api, id: string) {
  return api.post<TimeEntry>(`/time-entries/${id}/resume`);
}

export function createTimeEntry(api: Api, body: TimeEntryCreate) {
  return api.post<TimeEntry>("/time-entries", body);
}

export function updateTimeEntry(api: Api, id: string, body: TimeEntryUpdate) {
  return api.patch<TimeEntry>(`/time-entries/${id}`, body);
}

export function deleteTimeEntry(api: Api, id: string) {
  return api.del(`/time-entries/${id}`);
}
