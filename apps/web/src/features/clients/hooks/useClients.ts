import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { ClientCreate, ClientUpdate } from "@timeflow/shared";
import { useApi } from "../../../lib/api-provider";
import { queryKeys } from "../../../lib/query-keys";
import { t } from "../../../lib/i18n";
import * as api from "../api";

export function useClients() {
  const client = useApi();
  return useQuery({
    queryKey: queryKeys.clients,
    queryFn: () => api.listClients(client),
  });
}

export function useCreateClient() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ClientCreate) => api.createClient(client, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.clients });
      toast.success(t.clients.saved);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateClient() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: ClientUpdate }) =>
      api.updateClient(client, id, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.clients });
      toast.success(t.clients.saved);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useArchiveClient() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.archiveClient(client, id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.clients });
      toast.success(t.clients.archived);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
