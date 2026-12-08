import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type {
  SharedCommitment,
  SharedCommitmentContribute,
  SharedCommitmentCreate,
} from "@timeflow/shared";
import { useApi } from "@finance/lib/api";
import { useAuthReady } from "@finance/hooks/useAuthReady";
import { getFinanceMessages } from "../../../lib/i18n";
import { financeKeys } from "@finance/lib/query-keys";

export function useSharedCommitments() {
  const api = useApi();
  const authReady = useAuthReady();
  const queryClient = useQueryClient();
  const f = getFinanceMessages();

  const commitmentsQuery = useQuery({
    queryKey: financeKeys.sharedCommitments,
    queryFn: () => api.get<SharedCommitment[]>("/shared-commitments"),
    enabled: authReady,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: financeKeys.sharedCommitments });
    queryClient.invalidateQueries({ queryKey: financeKeys.transactions });
  };

  const createCommitment = useMutation({
    mutationFn: (body: SharedCommitmentCreate) =>
      api.post("/shared-commitments", body),
    onSuccess: () => {
      invalidate();
      toast.success(f.toasts.sharedCommitmentCreated);
    },
  });

  const contribute = useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: number;
      body: SharedCommitmentContribute;
    }) => api.post(`/shared-commitments/${id}/contribute`, body),
    onSuccess: () => {
      invalidate();
      toast.success(f.toasts.sharedCommitmentContributed);
    },
  });

  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/shared-commitments/${id}`),
    onSuccess: () => {
      invalidate();
      toast.success(f.toasts.sharedCommitmentDeleted);
    },
  });

  return {
    commitments: commitmentsQuery.data ?? [],
    loading: commitmentsQuery.isLoading,
    createCommitment,
    contribute,
    remove,
  };
}
