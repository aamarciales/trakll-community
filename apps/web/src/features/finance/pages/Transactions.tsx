import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Globe } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@finance/components/layout/PageHeader";
import { TxTabs } from "@finance/components/transactions/TxTabs";
import {
  TxFilters,
  periodToDates,
} from "@finance/components/transactions/TxFilters";
import { TransactionsTable } from "@finance/components/transactions/TransactionsTable";
import { TxFormDialog } from "@finance/components/transactions/TxFormDialog";
import { IntlPaymentWizard } from "@finance/components/transactions/IntlPaymentWizard";
import { InvoiceQuickView } from "@finance/components/invoices/InvoiceQuickView";
import { OcrPreviewDialog } from "@finance/components/import/OcrPreviewDialog";
import { CreateMenuDialog } from "@finance/components/common/CreateMenuDialog";
import { OcrProcessingOverlay } from "@finance/components/common/OcrProcessingOverlay";
import { CascadeDeleteDialog } from "@finance/components/common/CascadeDeleteDialog";
import { Button } from "@finance/components/ui/button";
import {
  useTransactions,
  type TabFilter,
  type EnrichedTransaction,
} from "@finance/hooks/useTransactions";
import { useInvoices } from "@finance/hooks/useInvoices";
import { useOcrFlow } from "@finance/hooks/useOcrFlow";
import { useFxRates } from "@finance/hooks/useFxRates";
import { useForex } from "@finance/hooks/useForex";
import { useAccounts } from "@finance/hooks/useAccounts";
import type { FinanceFxContext } from "@finance/hooks/useTransactions";

import {
  resolveInternalType,
  type TxFormValues,
} from "@finance/lib/validators";
import type { Transaction, CapitalAccount } from "@finance/types/domain";
import { useT } from "../../../lib/i18n";

export default function TransactionsPage() {
  const t = useT();
  const f = t.finance;
  const c = f.common;
  const [tab, setTab] = useState<TabFilter>("all");
  const [period, setPeriod] = useState("this-month");
  const [categoryId, setCategoryId] = useState("all");
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [editTx, setEditTx] = useState<Transaction | undefined>(undefined);
  const [duplicateTx, setDuplicateTx] = useState<Transaction | undefined>(
    undefined,
  );
  const [deleteTarget, setDeleteTarget] = useState<EnrichedTransaction | null>(
    null,
  );
  const [viewingInvoiceId, setViewingInvoiceId] = useState<number | null>(null);
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const ocr = useOcrFlow();
  const { accounts } = useAccounts();
  const capitalAccounts = useMemo<CapitalAccount[]>(
    () =>
      accounts.map((account) => ({
        id: account.id,
        name: account.name,
        amount: account.currentBalance,
        currency: account.currency,
      })),
    [accounts],
  );

  const dateRange = useMemo(() => periodToDates(period), [period]);
  const { trm, secondaryCurrency } = useFxRates();
  const { eurToUsd } = useForex();
  const rates = useMemo(
    (): FinanceFxContext => ({ trm, eurToUsd, secondaryCurrency }),
    [trm, eurToUsd, secondaryCurrency],
  );

  const {
    transactions,
    categories,
    loading,
    addTransaction,
    updateTransaction,
    deleteTransaction,
  } = useTransactions(
    {
      tab,
      periodStart: dateRange.start,
      periodEnd: dateRange.end,
      categoryId: categoryId !== "all" ? Number(categoryId) : undefined,
      search: search || undefined,
    },
    rates,
  );
  const { addInvoice } = useInvoices(rates);

  const handleCreate = useCallback(
    async (values: TxFormValues) => {
      const cat = categories.find((c) => c.id === values.categoryId);
      const internalType = resolveInternalType(cat?.name ?? "", values.type);
      await addTransaction({
        date: values.date,
        type: internalType,
        flowDirection: values.type === "income" ? "inflow" : "outflow",
        concept: values.concept,
        categoryId: values.categoryId,
        amount: values.amount,
        currency: values.currency,
        trm: values.trm,
        notes: values.notes ?? undefined,
        isRecurring: values.isRecurring ?? undefined,
        debtId: values.debtId ?? undefined,
        capitalAmount: values.capitalAmount ?? undefined,
        interestAmount:
          internalType === "debt_payment"
            ? (values.interestAmount ?? undefined)
            : undefined,
        titheExemption: values.titheExemption,
        attachments: values.attachments ?? undefined,
        accountId: values.accountId ?? null,
        actualAmount: values.actualAmount,
      });
      toast.success(f.toasts.transactionCreated);
    },
    [addTransaction, categories, f.toasts.transactionCreated],
  );

  const handleEdit = useCallback(
    async (values: TxFormValues) => {
      if (!editTx?.id) return;
      const cat = categories.find((c) => c.id === values.categoryId);
      const internalType = resolveInternalType(cat?.name ?? "", values.type);
      await updateTransaction(editTx.id, {
        date: values.date,
        type: internalType,
        flowDirection: values.type === "income" ? "inflow" : "outflow",
        concept: values.concept,
        categoryId: values.categoryId,
        amount: values.amount,
        currency: values.currency,
        trm: values.trm,
        notes: values.notes ?? undefined,
        isRecurring: values.isRecurring ?? undefined,
        debtId: values.debtId ?? undefined,
        capitalAmount: values.capitalAmount ?? undefined,
        interestAmount:
          internalType === "debt_payment"
            ? (values.interestAmount ?? undefined)
            : undefined,
        titheExemption: values.titheExemption,
        accountId: values.accountId ?? null,
        actualAmount: values.actualAmount,
        attachments: values.attachments ?? undefined,
      });
      setEditTx(undefined);
    },
    [editTx, updateTransaction, categories],
  );

  const handleDelete = useCallback(async () => {
    if (!deleteTarget?.id) return;
    try {
      const res = (await deleteTransaction(deleteTarget.id)) as {
        deleted: {
          transaction: number;
          invoice: number;
          items: string | number;
        };
      };
      if (res?.deleted.invoice > 0) {
        toast.success(f.toasts.transactionAndInvoiceDeleted);
      } else {
        toast.success(f.toasts.transactionDeleted);
      }
      setDeleteTarget(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : f.toasts.titheDeleteError);
    }
  }, [deleteTarget, deleteTransaction, f.toasts]);

  function openEdit(tx: EnrichedTransaction) {
    setEditTx(tx);
  }

  function closeForm() {
    setFormOpen(false);
    setEditTx(undefined);
    setDuplicateTx(undefined);
  }

  useEffect(() => {
    if (ocr.imageFile && !ocr.ocrResult && !ocr.processing) {
      ocr.processOCR();
    }
  }, [ocr.imageFile]);

  async function handleOcrInvoice(data: Parameters<typeof addInvoice>[0]) {
    await addInvoice(data);
    ocr.reset();
  }

  async function handleOcrTransaction(data: {
    concept: string;
    date: string;
    amount: number;
    currency: "COP" | "USD" | "EUR";
    categoryId: number;
    transactionType: "expense" | "income";
    attachments?: string[];
    accountId?: string | null;
    actualAmount?: number | null;
  }) {
    const cat = categories.find((c) => c.id === data.categoryId);
    const internalType = resolveInternalType(
      cat?.name ?? "",
      data.transactionType,
    );
    await addTransaction({
      date: data.date,
      type: internalType,
      concept: data.concept,
      categoryId: data.categoryId,
      amount: data.amount,
      currency: data.currency,
      trm: rates.trm,
      attachments: data.attachments,
      accountId: data.accountId ?? undefined,
      actualAmount: data.actualAmount,
    });
    toast.success(f.toasts.transactionCreated);
    ocr.reset();
  }

  return (
    <>
      <PageHeader
        title={f.transactions.title}
        subtitle={f.transactions.subtitle}
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => setWizardOpen(true)}
              className="gap-1.5"
            >
              <Globe className="h-4 w-4" />
              {f.transactions.intlPayment}
            </Button>
            <Button onClick={() => setCreateMenuOpen(true)} className="gap-1.5">
              <Plus className="h-4 w-4" />
              {f.transactions.new}
            </Button>
          </div>
        }
      />

      <div className="space-y-4">
        <div className="flex flex-col gap-3 items-start">
          <TxFilters
            categories={categories}
            period={period}
            onPeriodChange={setPeriod}
            categoryId={categoryId}
            onCategoryChange={setCategoryId}
            search={search}
            onSearchChange={setSearch}
          />
          <TxTabs value={tab} onChange={setTab} />
        </div>

        <div className="pt-panel overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-text-muted">{c.loading}</div>
          ) : (
            <TransactionsTable
              transactions={transactions}
              onEdit={openEdit}
              onDelete={(tx) => setDeleteTarget(tx)}
              onDuplicate={(tx) => {
                setDuplicateTx(tx);
                setFormOpen(true);
              }}
              onViewInvoice={(id) => setViewingInvoiceId(id)}
            />
          )}
        </div>
      </div>

      <TxFormDialog
        open={formOpen || !!editTx || !!duplicateTx}
        onOpenChange={(open) => {
          if (!open) closeForm();
        }}
        categories={categories}
        onSubmit={editTx ? handleEdit : handleCreate}
        editTx={editTx}
        prefillTx={duplicateTx}
        rates={rates}
      />

      <CascadeDeleteDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        onConfirm={handleDelete}
        entity="transaction"
        hasLinked={!!deleteTarget?.invoiceId}
      />

      <IntlPaymentWizard
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        categories={categories}
        rates={rates}
      />

      <InvoiceQuickView
        open={!!viewingInvoiceId}
        onOpenChange={(open) => {
          if (!open) setViewingInvoiceId(null);
        }}
        invoiceId={viewingInvoiceId}
      />

      <CreateMenuDialog
        open={createMenuOpen}
        onOpenChange={setCreateMenuOpen}
        onImageSelected={ocr.handleFileAccepted}
        onManual={() => setFormOpen(true)}
        label={f.createMenu.labelTransaction}
      />

      {ocr.processing && (
        <OcrProcessingOverlay message={f.transactions.processingOcr} />
      )}

      {ocr.ocrResult && ocr.imageFile && (
        <OcrPreviewDialog
          open={!!ocr.ocrResult}
          onOpenChange={(open) => {
            if (!open) ocr.reset();
          }}
          result={ocr.ocrResult}
          imageBlob={ocr.imageFile}
          categories={categories}
          capitalAccounts={capitalAccounts}
          officialTrm={trm}
          onSaveInvoice={handleOcrInvoice}
          onSaveTransaction={handleOcrTransaction}
        />
      )}
    </>
  );
}
