import type { FinanceStatementDecision } from "@timeflow/shared";
import { useState, useMemo } from "react";
import { useAuth } from "@clerk/react";
import { Loader2, ScanLine, FileSpreadsheet } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, useApi } from "@finance/lib/api";
import { toast } from "sonner";
import { PageHeader } from "@finance/components/layout/PageHeader";
import { Button } from "@finance/components/ui/button";
import { ImageDropzone } from "@finance/components/import/ImageDropzone";
import { CsvDropzone } from "@finance/components/import/CsvDropzone";
import { OcrPreviewDialog } from "@finance/components/import/OcrPreviewDialog";
import { CsvImportPreview } from "@finance/components/import/CsvImportPreview";
import { StatementImportPreview } from "@finance/components/import/StatementImportPreview";
import { processReceiptOCR, type OcrResult } from "@finance/lib/ocr";
import {
  detectBank,
  parseCSV,
  type ParsedTransaction,
  type DetectedBank,
} from "@finance/lib/csv-parser";
import { getEquivalentAmounts } from "@finance/lib/currency";
import { useFxRates } from "@finance/hooks/useFxRates";
import { useForex } from "@finance/hooks/useForex";
import { useSettings } from "@finance/hooks/useSettings";
import type { FinanceFxContext } from "@finance/hooks/useTransactions";
import { useInvoices, type InvoiceFormData } from "@finance/hooks/useInvoices";

import type { Category, StatementImport } from "@finance/types/domain";
import { useAccounts } from "@finance/hooks/useAccounts";
import { useT, fmt } from "../../../lib/i18n";
import { financeKeys } from "@finance/lib/query-keys";

const NEW_CATEGORY_PALETTE = [
  { color: "#06B6D4", icon: "tag" },
  { color: "#A855F7", icon: "sparkles" },
  { color: "#F43F5E", icon: "flame" },
  { color: "#84CC16", icon: "leaf" },
  { color: "#FB923C", icon: "zap" },
  { color: "#EAB308", icon: "star" },
  { color: "#0891B2", icon: "package" },
  { color: "#D946EF", icon: "wand-2" },
];

export default function ImportPage() {
  const t = useT();
  const f = t.finance;
  const { getToken } = useAuth();
  const { settings } = useSettings();
  const { trm, secondaryCurrency } = useFxRates();
  const { eurToUsd } = useForex();
  const rates = useMemo(
    (): FinanceFxContext => ({ trm, eurToUsd, secondaryCurrency }),
    [trm, eurToUsd, secondaryCurrency],
  );
  const { addInvoice } = useInvoices(rates);
  const api = useApi();
  const queryClient = useQueryClient();
  const { accounts } = useAccounts();

  const { data: categoriesData } = useQuery({
    queryKey: financeKeys.categories,
    queryFn: () => api.get<Category[]>("/categories"),
  });

  const categories = categoriesData ?? [];

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [ocrResult, setOcrResult] = useState<OcrResult | null>(null);

  const [csvFileName, setCsvFileName] = useState<string | null>(null);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvParsed, setCsvParsed] = useState<ParsedTransaction[] | null>(null);
  const [detectedBank, setDetectedBank] = useState<DetectedBank>("unknown");
  const [accountId, setAccountId] = useState("");
  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");
  const [openingBalance, setOpeningBalance] = useState("");
  const [closingBalance, setClosingBalance] = useState("");
  const [statementPreview, setStatementPreview] =
    useState<StatementImport | null>(null);
  const [committing, setCommitting] = useState(false);

  function handleImageAccepted(file: File) {
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setOcrResult(null);
  }

  function clearImage() {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setImagePreview(null);
    setOcrResult(null);
  }

  async function handleProcessOCR() {
    if (!imageFile) return;
    setProcessing(true);
    try {
      const token = await getToken();
      if (!token) {
        toast.error(f.toasts.ocrSessionError);
        return;
      }
      const result = await processReceiptOCR(imageFile, token);
      setOcrResult(result);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : f.toasts.ocrError);
    } finally {
      setProcessing(false);
    }
  }

  async function handleSaveInvoice(
    data: InvoiceFormData & { attachmentUrl?: string },
  ) {
    await addInvoice(data);
    clearImage();
  }

  function handleCsvAccepted(text: string, file: File) {
    setCsvFileName(file.name);
    setCsvFile(file);
    const bank = detectBank(text);
    setDetectedBank(bank);
    if (bank === "unknown") {
      toast.error(f.toasts.csvUnknownBank);
      return;
    }
    const parsed = parseCSV(text, bank);
    if (parsed.length === 0) {
      toast.error(f.toasts.csvEmpty);
      return;
    }
    setCsvParsed(parsed);
    const dates = parsed.map((row) => row.date).sort();
    setPeriodStart(dates[0] ?? "");
    setPeriodEnd(dates.at(-1) ?? "");
  }

  function clearCsv() {
    setCsvFileName(null);
    setCsvFile(null);
    setCsvParsed(null);
    setDetectedBank("unknown");
    setStatementPreview(null);
  }

  async function handleImportCsv(
    rows: Array<{
      date: string;
      concept: string;
      amount: number;
      originalAmount: number;
      currency: "COP" | "USD" | "EUR";
      categoryId: number;
      newCategoryName?: string;
      originalData?: Record<string, string>;
    }>,
  ) {
    const createdCategories = new Map<number, number>();
    const uniqueNewCats = new Map<
      number,
      { name: string; isIncome: boolean }
    >();

    for (const row of rows) {
      if (row.newCategoryName && !uniqueNewCats.has(row.categoryId)) {
        let isIncome = false;
        for (const r of rows) {
          if (r.newCategoryName === row.newCategoryName) {
            if (r.originalAmount > 0) {
              isIncome = true;
              break;
            }
            break;
          }
        }
        if (!isIncome) {
          const lower = row.newCategoryName.toLowerCase();
          if (
            lower.includes("ingreso") ||
            lower.includes("salario") ||
            lower.includes("adelanto") ||
            lower.includes("inversion")
          )
            isIncome = true;
        }
        uniqueNewCats.set(row.categoryId, {
          name: row.newCategoryName,
          isIncome,
        });
      }
    }

    try {
      let paletteIndex = 0;
      for (const [tempId, cat] of uniqueNewCats.entries()) {
        const styling =
          NEW_CATEGORY_PALETTE[paletteIndex % NEW_CATEGORY_PALETTE.length]!;
        paletteIndex++;
        const newCat = await api.post<Category>("/categories", {
          name: cat.name,
          color: styling.color,
          icon: styling.icon,
          type: cat.isIncome ? "income" : "expense",
        });
        createdCategories.set(tempId, newCat.id!);
      }

      if (uniqueNewCats.size > 0) {
        await queryClient.invalidateQueries({
          queryKey: financeKeys.categories,
        });
        toast.success(
          fmt(f.toasts.csvCategoriesCreated, { count: uniqueNewCats.size }),
        );
      }
    } catch {
      toast.error(f.toasts.csvCategoriesError);
      return;
    }

    const categoryMap = new Map<number, Category>();
    const currentCategories = await api.get<Category[]>("/categories");
    for (const c of currentCategories) {
      if (c.id != null) categoryMap.set(c.id, c);
    }

    if (
      !accountId ||
      !csvFile ||
      openingBalance === "" ||
      closingBalance === ""
    ) {
      toast.error(f.toasts.statementFieldsRequired);
      return;
    }

    try {
      const formData = new FormData();
      formData.append("file", csvFile);
      const uploaded = await api.upload<{ url: string }>(
        "/files/upload",
        formData,
      );
      const previewRows = rows.map((row, index) => {
        const realCategoryId = row.newCategoryName
          ? createdCategories.get(row.categoryId)!
          : row.categoryId;
        const cat = categoryMap.get(realCategoryId);

        let resolvedType: "income" | "expense" | "debt_payment" | "transfer" =
          "expense";
        if (cat?.name === "Deuda" || cat?.name === "Debt")
          resolvedType = "debt_payment";
        else if (cat?.name === "Transferencias" || cat?.name === "Transfers")
          resolvedType = "transfer";
        else resolvedType = row.originalAmount > 0 ? "income" : "expense";

        const txTrm = rates.trm;
        const { amountInBase, amountInSecondary } = getEquivalentAmounts(
          row.amount,
          row.currency,
          rates.secondaryCurrency,
          rates,
        );

        return {
          rowId: `${index + 1}`,
          date: row.date,
          concept: row.concept,
          categoryId: realCategoryId,
          signedAmount: row.originalAmount,
          currency: row.currency,
          trm: txTrm,
          amountInBase,
          amountInSecondary,
          secondaryCurrency: rates.secondaryCurrency,
          suggestedType: resolvedType,
          titheExemption:
            row.originalAmount > 0 ? ("already_tithed" as const) : undefined,
          externalReference:
            row.originalData?.["Referencia"] ??
            row.originalData?.["Reference"] ??
            row.originalData?.["Transaction ID"] ??
            null,
        };
      });
      const preview = await api.post<StatementImport>(
        "/statement-imports/preview",
        {
          accountId,
          institution: detectedBank,
          fileName: csvFile.name,
          fileUrl: uploaded.url,
          periodStart,
          periodEnd,
          openingBalance: Number(openingBalance),
          closingBalance: Number(closingBalance),
          rows: previewRows,
        },
      );
      setStatementPreview(preview);
      toast.success(f.toasts.statementPreviewReady);
    } catch {
      toast.error(f.toasts.statementPreviewError);
    }
  }

  async function handleCommitStatement(decisions: FinanceStatementDecision[]) {
    if (!statementPreview) return;
    setCommitting(true);
    try {
      await api.post(`/statement-imports/${statementPreview.id}/commit`, {
        decisions,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: financeKeys.transactions }),
        queryClient.invalidateQueries({ queryKey: financeKeys.accounts }),
        queryClient.invalidateQueries({ queryKey: financeKeys.reconciliation }),
        queryClient.invalidateQueries({ queryKey: financeKeys.dashboard }),
      ]);
      toast.success(f.toasts.statementImported);
      clearCsv();
    } catch (error) {
      toast.error(
        error instanceof ApiError && error.status === 409
          ? f.reconciliation.refreshPreview
          : f.toasts.csvImportError,
      );
    } finally {
      setCommitting(false);
    }
  }

  return (
    <>
      <PageHeader title={f.import.title} subtitle={f.import.subtitle} />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <section className="pt-panel p-6">
          <div className="mb-4 flex items-center gap-2">
            <ScanLine className="h-5 w-5 text-text-muted" />
            <h2 className="pt-section-heading">{f.import.scanTitle}</h2>
          </div>

          <ImageDropzone
            onFileAccepted={handleImageAccepted}
            preview={imagePreview}
            onClear={clearImage}
          />

          {imageFile && !ocrResult && (
            <Button
              onClick={handleProcessOCR}
              disabled={processing}
              className="mt-4 w-full gap-2"
            >
              {processing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {f.import.analyzing}
                </>
              ) : (
                f.import.processOcr
              )}
            </Button>
          )}
        </section>

        <section className="pt-panel p-6">
          <div className="mb-4 flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-text-muted" />
            <h2 className="pt-section-heading">{f.import.bankTitle}</h2>
          </div>

          {statementPreview ? (
            <StatementImportPreview
              statement={statementPreview}
              committing={committing}
              onCommit={handleCommitStatement}
              onCancel={() => setStatementPreview(null)}
            />
          ) : !csvParsed ? (
            <CsvDropzone
              onFileAccepted={handleCsvAccepted}
              fileName={csvFileName}
              onClear={clearCsv}
            />
          ) : (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-[12px] text-text-muted">
                  <span>{f.common.account}</span>
                  <select
                    value={accountId}
                    onChange={(event) => setAccountId(event.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-surface px-3 text-[13px] text-text"
                  >
                    <option value="">{f.import.selectAccount}</option>
                    {accounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.name} · {account.currency}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-[12px] text-text-muted">
                  <span>{f.import.openingBalance}</span>
                  <input
                    type="number"
                    value={openingBalance}
                    onChange={(e) => setOpeningBalance(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-surface px-3 font-mono text-[13px]"
                  />
                </label>
                <label className="space-y-1 text-[12px] text-text-muted">
                  <span>{f.import.periodStart}</span>
                  <input
                    type="date"
                    value={periodStart}
                    onChange={(e) => setPeriodStart(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-surface px-3 text-[13px]"
                  />
                </label>
                <label className="space-y-1 text-[12px] text-text-muted">
                  <span>{f.import.periodEnd}</span>
                  <input
                    type="date"
                    value={periodEnd}
                    onChange={(e) => setPeriodEnd(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-surface px-3 text-[13px]"
                  />
                </label>
                <label className="space-y-1 text-[12px] text-text-muted sm:col-span-2">
                  <span>{f.import.closingBalance}</span>
                  <input
                    type="number"
                    value={closingBalance}
                    onChange={(e) => setClosingBalance(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-surface px-3 font-mono text-[13px]"
                  />
                </label>
              </div>
              {accounts.length === 0 && (
                <p className="rounded-md bg-warning/10 p-3 text-[12px] text-text-muted">
                  {f.import.noAccounts}
                </p>
              )}
              <CsvImportPreview
                transactions={csvParsed}
                bank={detectedBank}
                categories={categories}
                onImport={handleImportCsv}
                onClose={clearCsv}
              />
            </div>
          )}
        </section>
      </div>

      {ocrResult && imageFile && (
        <OcrPreviewDialog
          open={!!ocrResult}
          onOpenChange={(open) => {
            if (!open) setOcrResult(null);
          }}
          result={ocrResult}
          imageBlob={imageFile}
          categories={categories}
          officialTrm={trm}
          onSaveInvoice={handleSaveInvoice}
        />
      )}
    </>
  );
}
