import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useApi } from "@finance/lib/api";
import { useAuthReady } from "@finance/hooks/useAuthReady";
import { getEquivalentAmounts } from "@finance/lib/currency";
import type { FinanceFxContext } from "@finance/hooks/useTransactions";
import type { Currency, DebtType, Debt, Category } from "@finance/types/domain";
import { getFinanceMessages, fmt } from "../../../lib/i18n";
import { financeKeys } from "@finance/lib/query-keys";

export interface DebtFormData {
  name: string;
  creditor: string;
  type: DebtType;
  originalAmount: number;
  currentBalance: number;
  currency: Currency;
  interestRate: number;
  monthlyPayment: number;
  totalInstallments: number;
  paidInstallments: number;
  nextPaymentDate: string;
  notes?: string;
}

export interface DebtPaymentData {
  amount: number;
  capitalAmount: number;
  interestAmount: number;
  date: string;
}

export function useDebts(rates: FinanceFxContext) {
  const api = useApi();
  const authReady = useAuthReady();
  const queryClient = useQueryClient();

  const { data: debts, isLoading: loadingDebts } = useQuery({
    queryKey: financeKeys.debts,
    queryFn: () => api.get<Debt[]>("/debts"),
    enabled: authReady,
  });

  const { data: categories } = useQuery({
    queryKey: financeKeys.categories,
    queryFn: () => api.get<Category[]>("/categories"),
    enabled: authReady,
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: financeKeys.debts });
    queryClient.invalidateQueries({ queryKey: financeKeys.transactions });
    queryClient.invalidateQueries({ queryKey: financeKeys.accounts });
    queryClient.invalidateQueries({ queryKey: financeKeys.dashboard });
  };

  const { mutateAsync: addDebtMutate } = useMutation({
    mutationFn: async (data: DebtFormData) => {
      await api.post("/debts", data);
    },
    onSuccess: () => {
      invalidateAll();
      toast.success(getFinanceMessages().toasts.debtRecorded);
    },
  });

  const { mutateAsync: updateDebtMutate } = useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: number;
      data: Partial<DebtFormData>;
    }) => {
      await api.put(`/debts/${id}`, data);
    },
    onSuccess: () => {
      invalidateAll();
      toast.success(getFinanceMessages().toasts.debtUpdated);
    },
  });

  const { mutateAsync: deleteDebtMutate } = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/debts/${id}`);
    },
    onSuccess: () => {
      invalidateAll();
      toast.success(getFinanceMessages().toasts.debtDeleted);
    },
  });

  const { mutateAsync: registerPaymentMutate } = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: DebtPaymentData }) => {
      const debt = debts?.find((d) => d.id === id);
      if (!debt) return;

      const { amountInBase, amountInSecondary } = getEquivalentAmounts(
        data.amount,
        debt.currency,
        rates.secondaryCurrency,
        rates,
      );
      const debtCategory = categories?.find(
        (c) => c.name === "Deuda" || c.name === "Debt",
      );
      if (!debtCategory) {
        toast.error(getFinanceMessages().toasts.debtCategoryMissing);
        return;
      }

      await api.post("/transactions", {
        date: data.date,
        type: "debt_payment",
        concept: `Installment · ${debt.name}`,
        categoryId: debtCategory.id,
        amount: data.amount,
        currency: debt.currency,
        trm: rates.trm,
        amountInBase,
        amountInSecondary,
        debtId: id,
        capitalAmount: data.capitalAmount,
        interestAmount: data.interestAmount,
      });

      const newBalance = Math.max(0, debt.currentBalance - data.capitalAmount);
      return { debtName: debt.name, newBalance };
    },
    onSuccess: (result) => {
      if (!result) return;
      invalidateAll();
      if (result.newBalance <= 0) {
        toast.success(
          fmt(getFinanceMessages().toasts.debtPaidOffNamed, {
            name: result.debtName,
          }),
        );
      } else {
        toast.success(getFinanceMessages().toasts.paymentRecorded);
      }
    },
  });

  return {
    debts: debts ?? [],
    loading: loadingDebts,
    addDebt: async (data: DebtFormData) => addDebtMutate(data),
    updateDebt: async (id: number, data: Partial<DebtFormData>) =>
      updateDebtMutate({ id, data }),
    deleteDebt: async (id: number) => deleteDebtMutate(id),
    registerPayment: async (id: number, data: DebtPaymentData) => {
      await registerPaymentMutate({ id, data });
    },
  };
}
