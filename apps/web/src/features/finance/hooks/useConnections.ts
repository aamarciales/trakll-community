import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@clerk/react";
import type { Connection, ConnectionInvite } from "@timeflow/shared";
import { ApiError, useApi } from "@finance/lib/api";
import { useAuthReady } from "@finance/hooks/useAuthReady";
import { getFinanceMessages } from "../../../lib/i18n";
import { financeKeys } from "@finance/lib/query-keys";

export function useConnections() {
  const api = useApi();
  const authReady = useAuthReady();
  const { userId: me } = useAuth();
  const queryClient = useQueryClient();
  const f = getFinanceMessages();

  const connectionsQuery = useQuery({
    queryKey: financeKeys.connections,
    queryFn: () => api.get<Connection[]>("/connections"),
    enabled: authReady,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: financeKeys.connections });
  };

  const invite = useMutation({
    mutationFn: (body: ConnectionInvite) =>
      api.post<Connection>("/connections", body),
    onSuccess: () => {
      invalidate();
      toast.success(f.toasts.connectionInvited);
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 404) {
        toast.error(f.toasts.connectionUserNotFound);
        return;
      }
      toast.error(err instanceof Error ? err.message : f.toasts.settingsSaveError);
    },
  });

  const accept = useMutation({
    mutationFn: (id: number) => api.post(`/connections/${id}/accept`),
    onSuccess: () => {
      invalidate();
      toast.success(f.toasts.connectionAccepted);
    },
  });

  const decline = useMutation({
    mutationFn: (id: number) => api.post(`/connections/${id}/decline`),
    onSuccess: () => {
      invalidate();
      toast.success(f.toasts.connectionDeclined);
    },
  });

  const cancel = useMutation({
    mutationFn: (id: number) => api.delete(`/connections/${id}`),
    onSuccess: () => {
      invalidate();
      toast.success(f.toasts.connectionCancelled);
    },
  });

  const connections = connectionsQuery.data ?? [];

  const peerMap = new Map<string, { userId: string; displayName: string }>();
  for (const c of connections.filter((x) => x.status === "accepted" && x.toUserId)) {
    const peerId = c.fromUserId === me ? c.toUserId! : c.fromUserId;
    peerMap.set(peerId, { userId: peerId, displayName: c.displayName });
  }

  return {
    connections,
    connectedPeers: [...peerMap.values()],
    incoming: connections.filter((c) => c.direction === "incoming"),
    outgoing: connections.filter(
      (c) => c.direction === "outgoing" && c.status === "pending",
    ),
    loading: connectionsQuery.isLoading,
    invite,
    accept,
    decline,
    cancel,
  };
}
