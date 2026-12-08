import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type {
  TimeEntryCreate,
  TimeEntryUpdate,
  TimerStart,
} from "@timeflow/shared";
import { useApi } from "../../../lib/api-provider";
import { queryKeys } from "../../../lib/query-keys";
import { t } from "../../../lib/i18n";
import * as api from "../api";

function invalidateTimer(qc: ReturnType<typeof useQueryClient>) {
  void qc.invalidateQueries({ queryKey: queryKeys.runningEntry });
  void qc.invalidateQueries({ queryKey: queryKeys.runningActivityEntry });
  void qc.invalidateQueries({ queryKey: queryKeys.recentProjects });
  void qc.invalidateQueries({ queryKey: queryKeys.timeEntryLists });
  void qc.invalidateQueries({ queryKey: queryKeys.billableLists });
}

export function useRunningEntry() {
  const client = useApi();
  return useQuery({
    queryKey: queryKeys.runningEntry,
    queryFn: () => api.getRunningEntry(client),
    refetchInterval: (q) =>
      q.state.data && q.state.data.endedAt === null ? 5000 : false,
  });
}

export function useRecentProjects() {
  const client = useApi();
  return useQuery({
    queryKey: queryKeys.recentProjects,
    queryFn: () => api.listRecentProjects(client),
  });
}

export function useTimeEntries(from?: number, to?: number) {
  const client = useApi();
  return useQuery({
    queryKey: queryKeys.timeEntries(from, to),
    queryFn: () => api.listTimeEntries(client, from, to),
  });
}

export function useStartTimer() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: TimerStart) => api.startTimer(client, body),
    onSuccess: () => invalidateTimer(qc),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useStopTimer() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.stopTimer(client, id),
    onSuccess: () => invalidateTimer(qc),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function usePauseTimer() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.pauseTimer(client, id),
    onSuccess: () => invalidateTimer(qc),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useResumeTimer() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.resumeTimer(client, id),
    onSuccess: () => invalidateTimer(qc),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useCreateTimeEntry() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: TimeEntryCreate) => api.createTimeEntry(client, body),
    onSuccess: () => {
      invalidateTimer(qc);
      toast.success(t.timer.saved);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateTimeEntry() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: TimeEntryUpdate }) =>
      api.updateTimeEntry(client, id, body),
    onSuccess: () => {
      invalidateTimer(qc);
      toast.success(t.timer.saved);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteTimeEntry() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.deleteTimeEntry(client, id),
    onSuccess: () => {
      invalidateTimer(qc);
      void qc.invalidateQueries({ queryKey: queryKeys.invoices });
      toast.success(t.timer.deleted);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
