import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { FinanceAccount } from "@finance/types/domain";
import type {
  FinanceAccountCreate,
  FinanceAccountUpdate,
  FinanceBalanceCheckpoint,
} from "@timeflow/shared";
import { useApi } from "@finance/lib/api";
import { financeKeys } from "@finance/lib/query-keys";
import { useAuthReady } from "@finance/hooks/useAuthReady";

export function useAccounts() {
  const api = useApi();
  const authReady = useAuthReady();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: financeKeys.accounts,
    queryFn: () => api.get<FinanceAccount[]>("/accounts"),
    enabled: authReady,
  });
  const create = useMutation({
    mutationFn: (body: FinanceAccountCreate) =>
      api.post<FinanceAccount>("/accounts", body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: financeKeys.accounts });
      await queryClient.invalidateQueries({ queryKey: financeKeys.dashboard });
    },
  });
  const update = useMutation({
    mutationFn: ({ id, ...body }: FinanceAccountUpdate & { id: string }) =>
      api.put<FinanceAccount>(`/accounts/${id}`, body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: financeKeys.accounts });
      await queryClient.invalidateQueries({ queryKey: financeKeys.dashboard });
    },
  });
  const archive = useMutation({
    mutationFn: (id: string) => api.delete(`/accounts/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: financeKeys.accounts });
      await queryClient.invalidateQueries({ queryKey: financeKeys.dashboard });
    },
  });
  const confirmBalance = useMutation({
    mutationFn: ({ id, ...body }: FinanceBalanceCheckpoint & { id: string }) =>
      api.put<FinanceAccount>(`/accounts/${id}/balance`, body),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: financeKeys.accounts }),
        queryClient.invalidateQueries({ queryKey: financeKeys.dashboard }),
        queryClient.invalidateQueries({ queryKey: financeKeys.reconciliation }),
      ]);
    },
  });
  return {
    accounts: query.data ?? [],
    loading: query.isPending,
    create,
    update,
    archive,
    confirmBalance,
  };
}
