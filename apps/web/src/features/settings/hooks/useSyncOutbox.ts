import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { SyncOutboxItem } from "@timeflow/shared";
import { useApi } from "../../../lib/api-provider";
import { queryKeys } from "../../../lib/query-keys";
import { t } from "../../../lib/i18n";

export function useSyncOutbox() {
  const client = useApi();
  return useQuery({
    queryKey: queryKeys.syncOutbox,
    queryFn: () => client.get<SyncOutboxItem[]>("/sync-outbox"),
  });
}

export function useRetrySync() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      client.post<SyncOutboxItem>(`/sync-outbox/${id}/retry`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.syncOutbox });
      toast.success(t.settings.syncRetried);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
