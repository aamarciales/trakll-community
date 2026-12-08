import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format, subMonths, startOfMonth, endOfMonth } from "date-fns";
import { useApi } from "@finance/lib/api";
import { useAuthReady } from "@finance/hooks/useAuthReady";
import type { Currency, TitheCommitment } from "@finance/types/domain";
import { financeKeys } from "@finance/lib/query-keys";

import type {
  TithePayment,
  TitheFunding,
  SettleTitheInput,
  RegisterTithePaymentInput,
} from "@timeflow/shared";
export type TithePaymentRecord = TithePayment;
export type RegisterPaymentData = RegisterTithePaymentInput;

export interface EnrichedTitheCommitment extends TitheCommitment {
  incomeConcept: string;
  incomeCategory: number;
  incomeCurrency: Currency;
  incomeOriginalAmount: number;
  amountPaidUsd: number;
}

export interface MonthlyCompliance {
  month: string;
  committed: number;
  paid: number;
  percent: number;
}

export function useTitheCommitments() {
  const api = useApi();
  const authReady = useAuthReady();
  const queryClient = useQueryClient();

  const {
    data: commitmentsData,
    isLoading: loadingCommitments,
    error: commitmentsError,
  } = useQuery({
    queryKey: financeKeys.titheCommitments,
    queryFn: () => api.get<EnrichedTitheCommitment[]>("/tithe-commitments"),
    enabled: authReady,
  });

  const {
    data: paymentsData,
    isLoading: loadingPayments,
    error: paymentsError,
  } = useQuery({
    queryKey: financeKeys.tithePayments,
    queryFn: () => api.get<TithePaymentRecord[]>("/tithe-payments"),
    enabled: authReady,
  });

  const {
    data: funding = [],
    isLoading: loadingFunding,
    error: fundingError,
  } = useQuery({
    queryKey: financeKeys.titheFunding,
    queryFn: () => api.get<TitheFunding[]>("/tithe-payments/available"),
    enabled: authReady,
  });

  const commitments: EnrichedTitheCommitment[] = commitmentsData ?? [];
  const payments = paymentsData ?? [];

  const monthlyCompliance = useMemo(() => {
    const now = new Date();
    const months: MonthlyCompliance[] = [];

    for (let i = 5; i >= 0; i--) {
      const d = subMonths(now, i);
      const monthKey = format(d, "yyyy-MM");
      const ms = format(startOfMonth(d), "yyyy-MM-dd");
      const me = format(endOfMonth(d), "yyyy-MM-dd");

      const monthCommitments = commitments.filter(
        (c) => c.date >= ms && c.date <= me,
      );
      const committed = monthCommitments.reduce((s, c) => s + c.totalAmount, 0);

      const paid = monthCommitments.reduce(
        (s, c) =>
          s +
          (c.status === "paid"
            ? c.totalAmount
            : Math.min(c.amountPaidUsd, c.totalAmount)),
        0,
      );

      const percent = committed > 0 ? Math.round((paid / committed) * 100) : 0;

      months.push({ month: monthKey, committed, paid, percent });
    }

    return months;
  }, [commitments]);

  const registerPayment = useMutation({
    mutationFn: (data: RegisterPaymentData) =>
      api.post<{ transactionId: number }>("/tithe-payments", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: financeKeys.titheFunding });
      queryClient.invalidateQueries({
        queryKey: financeKeys.tithePendingSummary,
      });
      queryClient.invalidateQueries({ queryKey: financeKeys.titheCommitments });
      queryClient.invalidateQueries({ queryKey: financeKeys.tithePayments });
      queryClient.invalidateQueries({ queryKey: financeKeys.transactions });
    },
  });

  const distributePayment = useMutation({
    mutationFn: (data: SettleTitheInput) =>
      api.post("/tithe-payments/settle", data),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: financeKeys.titheCommitments });
      queryClient.invalidateQueries({ queryKey: financeKeys.tithePayments });
      queryClient.invalidateQueries({ queryKey: financeKeys.titheFunding });
      queryClient.invalidateQueries({
        queryKey: financeKeys.tithePendingSummary,
      });
    },
  });

  const deletePayment = useMutation({
    mutationFn: (id: number) => api.delete(`/tithe-payments/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: financeKeys.titheFunding });
      queryClient.invalidateQueries({
        queryKey: financeKeys.tithePendingSummary,
      });
      queryClient.invalidateQueries({ queryKey: financeKeys.titheCommitments });
      queryClient.invalidateQueries({ queryKey: financeKeys.tithePayments });
      queryClient.invalidateQueries({ queryKey: financeKeys.transactions });
    },
  });

  const deleteCommitment = useMutation({
    mutationFn: (id: number) => api.delete(`/tithe-commitments/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: financeKeys.titheFunding });
      queryClient.invalidateQueries({
        queryKey: financeKeys.tithePendingSummary,
      });
      queryClient.invalidateQueries({ queryKey: financeKeys.titheCommitments });
      queryClient.invalidateQueries({ queryKey: financeKeys.transactions });
    },
  });

  return {
    commitments,
    payments,
    monthlyCompliance,
    funding,
    fundingError,
    error: commitmentsError ?? paymentsError,
    loading: loadingCommitments || loadingPayments || loadingFunding,
    registerPayment,
    distributePayment,
    deletePayment,
    deleteCommitment,
  };
}

export function useTithePaymentDetail(id: number) {
  const api = useApi();
  const authReady = useAuthReady();
  return useQuery({
    queryKey: financeKeys.tithePaymentDetail(id),
    queryFn: () =>
      api.get<import("@timeflow/shared").TithePaymentDetail>(
        `/tithe-payments/${id}`,
      ),
    enabled: authReady,
  });
}
