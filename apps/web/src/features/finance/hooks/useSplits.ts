import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { SplitCreate, SplitWithShares } from "@timeflow/shared";
import { useApi } from "@finance/lib/api";
import { useAuthReady } from "@finance/hooks/useAuthReady";
import { getFinanceMessages } from "../../../lib/i18n";
import { financeKeys } from "@finance/lib/query-keys";

export function useSplits() {
  const api = useApi();
  const authReady = useAuthReady();
  const queryClient = useQueryClient();
  const f = getFinanceMessages();

  const splitsQuery = useQuery({
    queryKey: financeKeys.splits,
    queryFn: () => api.get<SplitWithShares[]>("/splits"),
    enabled: authReady,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: financeKeys.splits });
    queryClient.invalidateQueries({ queryKey: financeKeys.contactBalances });
    queryClient.invalidateQueries({ queryKey: financeKeys.transactions });
  };

  const createSplit = useMutation({
    mutationFn: (body: SplitCreate) => api.post("/splits", body),
    onSuccess: () => {
      invalidate();
      toast.success(f.toasts.splitCreated);
    },
  });

  const settleShare = useMutation({
    mutationFn: ({
      splitId,
      shareId,
    }: {
      splitId: number;
      shareId: number;
    }) => api.post(`/splits/${splitId}/shares/${shareId}/settle`, {}),
    onSuccess: () => {
      invalidate();
      toast.success(f.toasts.shareSettled);
    },
  });

  return {
    splits: splitsQuery.data ?? [],
    loading: splitsQuery.isLoading,
    createSplit,
    settleShare,
  };
}
