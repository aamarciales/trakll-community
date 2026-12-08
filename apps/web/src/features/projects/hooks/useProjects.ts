import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { ProjectCreate, ProjectUpdate } from "@timeflow/shared";
import { useApi } from "../../../lib/api-provider";
import { queryKeys } from "../../../lib/query-keys";
import { t } from "../../../lib/i18n";
import * as api from "../api";

export function useProjects() {
  const client = useApi();
  return useQuery({
    queryKey: queryKeys.projects,
    queryFn: () => api.listProjects(client),
  });
}

export function useCreateProject() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ProjectCreate) => api.createProject(client, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.projects });
      toast.success(t.projects.saved);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateProject() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: ProjectUpdate }) =>
      api.updateProject(client, id, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.projects });
      toast.success(t.projects.saved);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useArchiveProject() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.archiveProject(client, id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.projects });
      toast.success(t.projects.archived);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
