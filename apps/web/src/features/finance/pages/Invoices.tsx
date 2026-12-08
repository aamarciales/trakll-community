import { useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { displayLocale } from "../lib/locale";
import { toast } from "sonner";
import { Plus, Receipt, Trash2, FileUp, Paperclip } from "lucide-react";
import { PageHeader } from "@finance/components/layout/PageHeader";
import { EmptyState } from "@finance/components/common/EmptyState";
import { Money } from "@finance/components/common/Money";
import { Badge } from "@finance/components/common/Badge";
import { CascadeDeleteDialog } from "@finance/components/common/CascadeDeleteDialog";
import { Button } from "@finance/components/ui/button";
import { InvoiceFormDialog } from "@finance/components/invoices/InvoiceFormDialog";
import { InvoiceDetailModal } from "@finance/components/invoices/InvoiceDetailModal";
import { ImportCsvDialog } from "@finance/components/invoices/ImportCsvDialog";
import { OcrPreviewDialog } from "@finance/components/import/OcrPreviewDialog";
import { CreateMenuDialog } from "@finance/components/common/CreateMenuDialog";
import { OcrProcessingOverlay } from "@finance/components/common/OcrProcessingOverlay";
import { useInvoices, type EnrichedInvoice } from "@finance/hooks/useInvoices";
import { useTransactions } from "@finance/hooks/useTransactions";
import { useOcrFlow } from "@finance/hooks/useOcrFlow";
import { useFxRates } from "@finance/hooks/useFxRates";
import { useForex } from "@finance/hooks/useForex";
import { useAccounts } from "@finance/hooks/useAccounts";
import type { FinanceFxContext } from "@finance/hooks/useTransactions";
import { resolveInternalType } from "@finance/lib/validators";
import type { Invoice, CapitalAccount } from "@finance/types/domain";
import { useT, fmt } from "../../../lib/i18n";

export default function InvoicesPage() {
  const t = useT();
  const f = t.finance;
  const c = f.common;
  const { trm, secondaryCurrency } = useFxRates();
  const { eurToUsd } = useForex();
  const rates: FinanceFxContext = { trm, eurToUsd, secondaryCurrency };
  const {
    invoices,
    categories,
    loading,
    addInvoice,
    updateInvoice,
    deleteInvoice,
  } = useInvoices(rates);
  const { addTransaction } = useTransactions({ tab: "all" }, rates);
  const ocr = useOcrFlow();
  const [formOpen, setFormOpen] = useState(false);
  const [editInvoice, setEditInvoice] = useState<EnrichedInvoice | null>(null);
  const [detailData, setDetailData] = useState<EnrichedInvoice | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Invoice | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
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

  async function handleSelect(id: number) {
    const inv = invoices.find((i) => i.id === id);
    if (!inv) return;
    setDetailData(inv);
  }

  async function handleDelete() {
    if (!deleteTarget?.id) return;
    try {
      await deleteInvoice(deleteTarget.id);
      setDeleteTarget(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : f.toasts.invoiceDeletedOnly);
    }
  }

  function handleEdit() {
    if (!detailData) return;
    setEditInvoice(detailData);
    setDetailData(null);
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
        title={f.invoices.title}
        subtitle={f.invoices.subtitle}
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => setImportOpen(true)}
              className="gap-1.5"
            >
              <FileUp className="h-4 w-4" />
              {f.invoices.importCsv}
            </Button>
            <Button onClick={() => setCreateMenuOpen(true)} className="gap-1.5">
              <Plus className="h-4 w-4" />
              {f.invoices.new}
            </Button>
          </div>
        }
      />

      {loading ? (
        <div className="py-10 text-center text-text-muted">{c.loading}</div>
      ) : invoices.length === 0 ? (
        <EmptyState
          title={f.invoices.noInvoices}
          description={f.invoices.noInvoicesHint}
          icon={<Receipt className="h-8 w-8 text-text-faint" />}
        />
      ) : (
        <div className="overflow-x-hidden">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {invoices.map((inv) => (
              <InvoiceCard
                key={inv.id}
                invoice={inv}
                onClick={() => handleSelect(inv.id!)}
                onDelete={() => setDeleteTarget(inv)}
                f={f}
              />
            ))}
          </div>
        </div>
      )}

      <InvoiceFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        categories={categories}
        onSubmit={addInvoice}
      />

      <InvoiceFormDialog
        open={!!editInvoice}
        onOpenChange={(open) => {
          if (!open) setEditInvoice(null);
        }}
        categories={categories}
        onSubmit={async (data) => {
          if (!editInvoice?.id) return;
          await updateInvoice(editInvoice.id, data, editInvoice);
          setEditInvoice(null);
        }}
        editInvoice={editInvoice ?? undefined}
      />

      {detailData && (
        <InvoiceDetailModal
          open={!!detailData}
          onOpenChange={(open) => {
            if (!open) setDetailData(null);
          }}
          invoice={detailData}
          onEdit={handleEdit}
          onDelete={() => {
            setDeleteTarget(detailData);
            setDetailData(null);
          }}
        />
      )}

      <CascadeDeleteDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        onConfirm={handleDelete}
        entity="invoice"
        hasLinked={!!deleteTarget?.transactionId}
      />

      <ImportCsvDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        categories={categories}
        rates={rates}
      />

      <CreateMenuDialog
        open={createMenuOpen}
        onOpenChange={setCreateMenuOpen}
        onImageSelected={ocr.handleFileAccepted}
        onManual={() => setFormOpen(true)}
        label={f.createMenu.labelInvoice}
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

function InvoiceCard({
  invoice,
  onClick,
  onDelete,
  f,
}: {
  invoice: Invoice;
  onClick: () => void;
  onDelete: () => void;
  f: ReturnType<typeof useT>["finance"];
}) {
  const dateLabel = invoice.date
    ? (() => {
        const d = parseISO(invoice.date);
        return isNaN(d.getTime())
          ? "—"
          : format(d, "dd MMM yyyy", { locale: displayLocale });
      })()
    : "—";

  return (
    <div
      className="group cursor-pointer pt-panel p-5 transition-colors hover:bg-surface-2/40"
      onClick={onClick}
    >
      <div className="mb-3 flex items-start justify-between">
        <div className="min-w-0">
          <div className="text-[14px] font-medium truncate">
            {invoice.merchant}
          </div>
          {invoice.branch && (
            <div className="text-[12px] text-text-muted">{invoice.branch}</div>
          )}
        </div>
        <button
          type="button"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-btn)] text-text-muted hover:bg-surface-2"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          aria-label={f.common.delete}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mb-2 font-mono text-[13px] text-text-muted">
        {dateLabel}
      </div>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Money
            amount={invoice.total}
            currency={invoice.currency}
            variant="inline"
            className="font-semibold"
          />
          {invoice.attachmentUrl && (
            <Paperclip className="h-3.5 w-3.5 text-text-muted" />
          )}
        </div>
        <Badge tone="gray">
          {fmt(f.ocr.itemsCount, { count: invoice.itemCount })}
        </Badge>
      </div>
    </div>
  );
}
