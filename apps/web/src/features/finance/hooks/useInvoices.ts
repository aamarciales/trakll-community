import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useApi } from "@finance/lib/api";
import { useAuthReady } from "@finance/hooks/useAuthReady";
import { useAccounts } from "@finance/hooks/useAccounts";
import {
  computeAmountsWithActual,
  isUnchangedUnavailableAccount,
  resolveEditedAccountAmount,
} from "@finance/lib/currency";
import { isInflowTransaction } from "@finance/lib/tx-polarity";
import { resolveInternalType } from "@finance/lib/validators";
import type { FinanceFxContext } from "@finance/hooks/useTransactions";
import type {
  Invoice,
  InvoiceItem,
  Category,
  Transaction,
  Currency,
} from "@finance/types/domain";
import { getFinanceMessages } from "../../../lib/i18n";
import { resolveInvoiceTotals } from "@finance/lib/invoice-totals";
import { financeKeys } from "@finance/lib/query-keys";

export interface EnrichedInvoice extends Invoice {
  items: InvoiceItem[];
  transactionConcept?: string;
  transactionCategoryId?: number;
  transactionType?: "expense" | "income" | "debt_payment" | "transfer";
  transactionTrm?: number;
  transactionFlowDirection?: "inflow" | "outflow";
  transactionAmountInSecondary?: number;
  transactionAccountId?: string | null;
  transactionAccountAmount?: number | null;
}

export interface InvoiceFormData {
  merchant: string;
  branch?: string;
  date: string;
  currency: Currency;
  items: Array<{
    name: string;
    quantity: number;
    unitPrice: number;
    subCategory?: string;
  }>;
  categoryId: number;
  transactionType?: "expense" | "income";
  subtotal?: number;
  discount?: number;
  total?: number;
  attachmentUrl?: string;
  accountId?: string | null;
  actualAmount?: number | null;
}

export function useInvoices(rates: FinanceFxContext) {
  const api = useApi();
  const authReady = useAuthReady();
  const queryClient = useQueryClient();
  const { accounts } = useAccounts();

  const { data: rawInvoices, isLoading: loadingInv } = useQuery({
    queryKey: financeKeys.invoices,
    queryFn: () => api.get<Invoice[]>("/invoices"),
    enabled: authReady,
  });

  const { data: rawItems, isLoading: loadingItems } = useQuery({
    queryKey: financeKeys.invoiceItems,
    queryFn: () => api.get<InvoiceItem[]>("/invoice-items"),
    enabled: authReady,
  });

  const { data: categories, isLoading: loadingCats } = useQuery({
    queryKey: financeKeys.categories,
    queryFn: () => api.get<Category[]>("/categories"),
    enabled: authReady,
  });

  const { data: transactions } = useQuery({
    queryKey: financeKeys.transactions,
    queryFn: () => api.get<Transaction[]>("/transactions"),
    enabled: authReady,
  });

  const categoryMap = useMemo(() => {
    const m = new Map<number, Category>();
    if (categories) {
      for (const c of categories) {
        if (c.id != null) m.set(c.id, c);
      }
    }
    return m;
  }, [categories]);

  const enrichedInvoices: EnrichedInvoice[] = useMemo(() => {
    if (!rawInvoices || !rawItems) return [];

    return rawInvoices
      .map((inv): EnrichedInvoice => {
        const items = rawItems.filter((i) => i.invoiceId === inv.id);
        const tx = transactions?.find((t) => t.id === inv.transactionId);

        return {
          ...inv,
          items,
          transactionConcept: tx?.concept,
          transactionCategoryId: tx?.categoryId,
          transactionType: tx?.type,
          transactionFlowDirection: tx
            ? isInflowTransaction(tx)
              ? "inflow"
              : "outflow"
            : undefined,
          transactionTrm: tx?.trm,
          transactionAmountInSecondary: tx?.amountInSecondary,
          transactionAccountId: tx?.accountId ?? null,
          transactionAccountAmount: tx?.accountAmount ?? null,
        };
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [rawInvoices, rawItems, transactions]);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: financeKeys.invoices });
    queryClient.invalidateQueries({ queryKey: financeKeys.invoiceItems });
    queryClient.invalidateQueries({ queryKey: financeKeys.transactions });
    queryClient.invalidateQueries({ queryKey: financeKeys.accounts });
    queryClient.invalidateQueries({ queryKey: financeKeys.dashboard });
  };

  const addInvoice = async (data: InvoiceFormData) => {
    const { subtotal, discount, total } = resolveInvoiceTotals(data);
    const account = accounts.find((a) => a.id === data.accountId);
    const { trm, amountInBase, amountInSecondary, accountAmount } =
      computeAmountsWithActual(
        total,
        data.currency,
        account,
        data.actualAmount,
        rates.secondaryCurrency,
        rates,
      );

    // 1. Create invoice
    const inv = await api.post<Invoice>("/invoices", {
      transactionId: 0,
      merchant: data.merchant,
      branch: data.branch,
      date: data.date,
      subtotal,
      discount: discount || undefined,
      total,
      currency: data.currency,
      trm,
      itemCount: data.items.length,
      attachmentUrl: data.attachmentUrl,
    });

    // 2. Create items
    for (const item of data.items) {
      await api.post("/invoice-items", {
        invoiceId: inv.id,
        name: item.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        totalPrice: item.quantity * item.unitPrice,
        subCategory: item.subCategory,
      });
    }

    const visibleType = data.transactionType ?? "expense";
    const categoryName = categoryMap.get(data.categoryId)?.name ?? "";
    const txType = resolveInternalType(categoryName, visibleType);

    // 3. Create transaction
    const tx = await api.post<Transaction>("/transactions", {
      date: data.date,
      type: txType,
      flowDirection: visibleType === "income" ? "inflow" : "outflow",
      concept: `${data.merchant}${data.branch ? ` · ${data.branch}` : ""}`,
      categoryId: data.categoryId,
      amount: total,
      currency: data.currency,
      trm,
      amountInBase,
      amountInSecondary,
      accountAmount,
      invoiceId: inv.id,
      accountId: data.accountId ?? null,
    });

    // 4. Link invoice to transaction
    await api.put(`/invoices/${inv.id}`, { transactionId: tx.id });

    invalidateAll();
    toast.success(getFinanceMessages().toasts.invoiceCreated);
  };

  const updateInvoice = async (
    id: number,
    data: InvoiceFormData,
    existing: EnrichedInvoice,
  ) => {
    const { subtotal, discount, total } = resolveInvoiceTotals(data, existing);
    const accountId =
      data.accountId !== undefined
        ? data.accountId
        : (existing.transactionAccountId ?? null);
    const account = accounts.find((a) => a.id === accountId);
    const {
      trm,
      amountInBase,
      amountInSecondary,
      accountAmount: derivedAccountAmount,
    } = computeAmountsWithActual(
      total,
      data.currency,
      account,
      data.actualAmount,
      rates.secondaryCurrency,
      { ...rates, trm: existing.transactionTrm ?? existing.trm ?? rates.trm },
    );
    const accountAmount = resolveEditedAccountAmount({
      derivedAccountAmount,
      nextAccountId: accountId,
      previousAccountId: existing.transactionAccountId,
      previousAccountAmount: existing.transactionAccountAmount,
      accountIsActive: account != null,
    });
    const keepExistingAccountAssociation = isUnchangedUnavailableAccount(
      accountId,
      existing.transactionAccountId,
      account != null,
    );

    // Update invoice
    await api.put(`/invoices/${id}`, {
      merchant: data.merchant,
      branch: data.branch,
      date: data.date,
      subtotal,
      discount,
      total,
      currency: data.currency,
      trm,
      itemCount: data.items.length,
      attachmentUrl: data.attachmentUrl,
    });

    // Replace items (delete old, create new)
    for (const item of existing.items) {
      if (item.id) await api.delete(`/invoice-items/${item.id}`);
    }

    for (const item of data.items) {
      await api.post("/invoice-items", {
        invoiceId: id,
        name: item.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        totalPrice: item.quantity * item.unitPrice,
        subCategory: item.subCategory,
      });
    }

    const visibleType =
      data.transactionType ??
      (existing.transactionFlowDirection === "inflow" ? "income" : "expense");
    const categoryName = categoryMap.get(data.categoryId)?.name ?? "";
    const txType = resolveInternalType(categoryName, visibleType);

    // Update transaction
    if (existing.transactionId) {
      await api.put(`/transactions/${existing.transactionId}`, {
        date: data.date,
        type: txType,
        flowDirection: visibleType === "income" ? "inflow" : "outflow",
        concept: `${data.merchant}${data.branch ? ` · ${data.branch}` : ""}`,
        categoryId: data.categoryId,
        ...(total !== existing.total ||
        data.currency !== existing.currency ||
        accountId !== existing.transactionAccountId ||
        (data.actualAmount !== undefined &&
          data.actualAmount !== existing.transactionAccountAmount)
          ? {
              amount: total,
              currency: data.currency,
              trm,
              amountInBase,
              amountInSecondary,
              accountAmount,
            }
          : {}),
        ...(!keepExistingAccountAssociation && { accountId }),
      });
    }

    invalidateAll();
    toast.success(getFinanceMessages().toasts.invoiceUpdated);
  };

  const deleteInvoice = async (id: number) => {
    const res = await api.delete<{
      deleted: { invoice: number; transaction: number; items: string | number };
      transactionOrphanedDueToTithe?: boolean;
    }>(`/invoices/${id}`);
    invalidateAll();
    if (res.transactionOrphanedDueToTithe) {
      toast.warning(getFinanceMessages().toasts.invoiceDeletedTithe);
    } else if (res.deleted.transaction > 0) {
      toast.success(getFinanceMessages().toasts.invoiceDeleted);
    } else {
      toast.success(getFinanceMessages().toasts.invoiceDeletedOnly);
    }
  };

  return {
    invoices: enrichedInvoices,
    categories: categories ?? [],
    categoryMap,
    loading: loadingInv || loadingItems || loadingCats,
    addInvoice,
    updateInvoice,
    deleteInvoice,
  };
}
