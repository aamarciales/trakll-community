import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type {
  ActivityCreate,
  ActivityUpdate,
  ActivityEntryCreate,
  ActivityEntryUpdate,
  ActivityTimerStart,
} from "@timeflow/shared";
import { useApi } from "../../../lib/api-provider";
import { queryKeys } from "../../../lib/query-keys";
import { browserTimeZone } from "../../../lib/zoned-calendar";
import { t } from "../../../lib/i18n";
import * as api from "../api";

function invalidateGoals(qc: ReturnType<typeof useQueryClient>) {
  void qc.invalidateQueries({ queryKey: queryKeys.runningActivityEntry });
  void qc.invalidateQueries({ queryKey: queryKeys.goalsSummaries });
  void qc.invalidateQueries({ queryKey: queryKeys.activityEntryLists });
}

export function useActivities() {
  const client = useApi();
  return useQuery({
    queryKey: queryKeys.activities,
    queryFn: () => api.listActivities(client),
  });
}

export function useCreateActivity() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ActivityCreate) => api.createActivity(client, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.activities });
      void qc.invalidateQueries({ queryKey: queryKeys.goalsSummaries });
      toast.success(t.goals.activitySaved);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateActivity() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: ActivityUpdate }) =>
      api.updateActivity(client, id, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.activities });
      void qc.invalidateQueries({ queryKey: queryKeys.goalsSummaries });
      toast.success(t.goals.activitySaved);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useArchiveActivity() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.archiveActivity(client, id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.activities });
      void qc.invalidateQueries({ queryKey: queryKeys.goalsSummaries });
      toast.success(t.goals.activityArchived);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useRunningActivityEntry() {
  const client = useApi();
  return useQuery({
    queryKey: queryKeys.runningActivityEntry,
    queryFn: () => api.getRunningActivityEntry(client),
    refetchInterval: (q) =>
      q.state.data && q.state.data.endedAt === null ? 5000 : false,
  });
}

export function useActivityEntries(from?: number, to?: number) {
  const client = useApi();
  return useQuery({
    queryKey: queryKeys.activityEntries(from, to),
    queryFn: () => api.listActivityEntries(client, from, to),
  });
}

export function useGoalsSummary() {
  const client = useApi();
  const timeZone = browserTimeZone();
  return useQuery({
    queryKey: queryKeys.goalsSummary(timeZone),
    queryFn: () => api.getGoalsSummary(client, timeZone),
  });
}

export function useStartActivityTimer() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ActivityTimerStart) =>
      api.startActivityTimer(client, body),
    onSuccess: () => {
      invalidateGoals(qc);
      void qc.invalidateQueries({ queryKey: queryKeys.runningEntry });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useStopActivityTimer() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.stopActivityTimer(client, id),
    onSuccess: () => invalidateGoals(qc),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function usePauseActivityTimer() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.pauseActivityTimer(client, id),
    onSuccess: () => invalidateGoals(qc),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useResumeActivityTimer() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.resumeActivityTimer(client, id),
    onSuccess: () => invalidateGoals(qc),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useCreateActivityEntry() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ActivityEntryCreate) =>
      api.createActivityEntry(client, body),
    onSuccess: () => {
      invalidateGoals(qc);
      toast.success(t.goals.entrySaved);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateActivityEntry() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: ActivityEntryUpdate }) =>
      api.updateActivityEntry(client, id, body),
    onSuccess: () => {
      invalidateGoals(qc);
      toast.success(t.goals.entrySaved);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteActivityEntry() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.deleteActivityEntry(client, id),
    onSuccess: () => {
      invalidateGoals(qc);
      toast.success(t.goals.entryDeleted);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
