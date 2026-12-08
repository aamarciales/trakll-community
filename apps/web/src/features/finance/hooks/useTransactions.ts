import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useApi } from "@finance/lib/api";
import { useAuthReady } from "@finance/hooks/useAuthReady";
import { useAccounts } from "@finance/hooks/useAccounts";
import {
  computeAmountsWithActual,
  isUnchangedUnavailableAccount,
  resolveEditedAccountAmount,
} from "@finance/lib/currency";
import type { Transaction, Category, Currency } from "@finance/types/domain";
import { isInflowTransaction } from "@finance/lib/tx-polarity";
import type {
  FinanceTransactionCreate,
  FinanceTransactionUpdate,
} from "@timeflow/shared";
import { financeKeys } from "@finance/lib/query-keys";

export interface FinanceFxContext {
  trm: number;
  eurToUsd: number;
  secondaryCurrency: Currency;
}

export type TabFilter = "all" | "inflow" | "outflow" | "recurring";

export interface TxFilters {
  tab?: TabFilter;
  periodStart?: string;
  periodEnd?: string;
  categoryId?: number;
  search?: string;
}

export interface EnrichedTransaction extends Transaction {
  category: Category;
}

export function isKpiTransaction(tx: Transaction): boolean {
  return tx.type !== "transfer";
}

export function useTransactions(
  filters: TxFilters = {},
  rates: FinanceFxContext,
) {
  const { tab, periodStart, periodEnd, categoryId, search } = filters;
  const api = useApi();
  const authReady = useAuthReady();
  const queryClient = useQueryClient();
  const { accounts } = useAccounts();

  const { data: rawTransactions, isLoading: loadingTxs } = useQuery({
    queryKey: financeKeys.transactions,
    queryFn: () => api.get<Transaction[]>("/transactions"),
    enabled: authReady,
  });

  const { data: categories, isLoading: loadingCats } = useQuery({
    queryKey: financeKeys.categories,
    queryFn: () => api.get<Category[]>("/categories"),
    enabled: authReady,
  });

  const filteredTransactions = useMemo(() => {
    if (!rawTransactions) return [];
    return rawTransactions.filter((tx) => {
      if (tab === "inflow" && !isInflowTransaction(tx)) return false;
      if (tab === "outflow" && isInflowTransaction(tx)) return false;
      if (tab === "recurring" && !tx.isRecurring) return false;
      if (periodStart && tx.date < periodStart) return false;
      if (periodEnd && tx.date > periodEnd) return false;
      if (categoryId && tx.categoryId !== categoryId) return false;
      if (search && !tx.concept.toLowerCase().includes(search.toLowerCase()))
        return false;
      return true;
    });
  }, [rawTransactions, tab, periodStart, periodEnd, categoryId, search]);

  const categoryMap = useMemo(() => {
    const m = new Map<number, Category>();
    if (categories) {
      for (const c of categories) {
        if (c.id != null) m.set(c.id, c);
      }
    }
    return m;
  }, [categories]);

  const enriched: EnrichedTransaction[] = useMemo(() => {
    return filteredTransactions
      .map((tx) => ({
        ...tx,
        category: categoryMap.get(tx.categoryId)!,
      }))
      .filter((tx) => tx.category);
  }, [filteredTransactions, categoryMap]);

  // Mutations
  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: financeKeys.transactions });
    queryClient.invalidateQueries({ queryKey: financeKeys.accounts });
    queryClient.invalidateQueries({ queryKey: financeKeys.dashboard });
    queryClient.invalidateQueries({ queryKey: financeKeys.debts });
    queryClient.invalidateQueries({ queryKey: financeKeys.titheCommitments });
    queryClient.invalidateQueries({ queryKey: financeKeys.tithePayments });
  };

  const { mutateAsync: addTxMutate } = useMutation({
    mutationFn: (data: FinanceTransactionCreate) =>
      api.post<Transaction>("/transactions", data),
    onSuccess: invalidateAll,
  });

  const { mutateAsync: updateTxMutate } = useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: number;
      data: FinanceTransactionUpdate;
    }) => api.put(`/transactions/${id}`, data),
    onSuccess: invalidateAll,
  });

  const { mutateAsync: deleteTxMutate } = useMutation({
    mutationFn: (id: number) =>
      api.delete<{
        deleted: {
          transaction: number;
          invoice: number;
          items: string | number;
        };
      }>(`/transactions/${id}`),
    onSuccess: invalidateAll,
  });

  const addTransaction = async (
    data: Omit<
      Transaction,
      | "id"
      | "createdAt"
      | "updatedAt"
      | "amountInBase"
      | "amountInSecondary"
      | "accountAmount"
    > & { actualAmount?: number | null },
  ) => {
    const account = accounts.find((a) => a.id === data.accountId);
    const { amountInBase, amountInSecondary, accountAmount, trm } =
      computeAmountsWithActual(
        data.amount,
        data.currency,
        account,
        data.actualAmount,
        rates.secondaryCurrency,
        { ...rates, trm: data.trm ?? rates.trm },
      );
    const { actualAmount: _, ...txData } = data;
    const tx = await addTxMutate({
      ...txData,
      trm,
      amountInBase,
      amountInSecondary,
      accountAmount,
      secondaryCurrency: rates.secondaryCurrency,
      titheExemption: data.titheExemption ?? null,
    });
    return tx.id;
  };

  const updateTransaction = async (
    id: number,
    data: Partial<Omit<Transaction, "id" | "createdAt">> & {
      actualAmount?: number | null;
    },
  ) => {
    const update = { ...data };
    const tx = rawTransactions?.find((t) => t.id === id);
    if (
      (data.amount !== undefined && data.amount !== tx?.amount) ||
      (data.currency !== undefined && data.currency !== tx?.currency) ||
      (data.accountId !== undefined && data.accountId !== tx?.accountId) ||
      (data.actualAmount !== undefined &&
        data.actualAmount !== tx?.accountAmount) ||
      (data.trm !== undefined && data.trm !== tx?.trm)
    ) {
      const amount = data.amount ?? tx?.amount ?? 0;
      const currency = data.currency ?? tx?.currency ?? "COP";
      const accountId =
        data.accountId !== undefined ? data.accountId : tx?.accountId;
      const account = accounts.find((a) => a.id === accountId);
      const {
        amountInBase,
        amountInSecondary,
        accountAmount: derivedAccountAmount,
        trm,
      } = computeAmountsWithActual(
        amount,
        currency,
        account,
        data.actualAmount,
        rates.secondaryCurrency,
        { ...rates, trm: data.trm ?? tx?.trm ?? rates.trm },
      );
      const accountAmount = resolveEditedAccountAmount({
        derivedAccountAmount,
        nextAccountId: accountId,
        previousAccountId: tx?.accountId,
        previousAccountAmount: tx?.accountAmount,
        accountIsActive: account != null,
      });
      if (
        isUnchangedUnavailableAccount(accountId, tx?.accountId, account != null)
      ) {
        delete update.accountId;
      }
      Object.assign(update, {
        trm,
        amountInBase,
        amountInSecondary,
        accountAmount,
        secondaryCurrency: rates.secondaryCurrency,
      });
    }
    const { actualAmount: _, ...updateClean } = update;
    await updateTxMutate({ id, data: updateClean });
  };

  const deleteTransaction = async (id: number) => {
    return deleteTxMutate(id);
  };

  return {
    transactions: enriched,
    categories: categories ?? [],
    loading: loadingTxs || loadingCats,
    addTransaction,
    updateTransaction,
    deleteTransaction,
  };
}

export function sumBaseCurrency(txs: Transaction[]): number {
  return txs
    .filter(isKpiTransaction)
    .reduce((sum, tx) => sum + tx.amountInBase, 0);
}
