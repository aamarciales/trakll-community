import type { Transaction } from "@finance/types/domain";
import { CURRENCIES, type TxFormValues } from "@finance/lib/validators";
import { isInflowTransaction } from "@finance/lib/tx-polarity";

export const MAX_FILES = 5;
export const MAX_FILE_SIZE = 10 * 1024 * 1024;
export const ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/heic",
  "application/pdf",
];

export interface PendingFile {
  file: File;
  preview?: string;
}

export function toVisibleType(
  txType: Transaction["type"],
): "expense" | "income" {
  return txType === "income" ? "income" : "expense";
}

export function buildDefaults(
  editTx: Transaction | undefined,
  rates: { trm: number },
  defaultCurrency: TxFormValues["currency"],
  prefillTx?: Transaction,
): TxFormValues {
  const source = editTx ?? prefillTx;
  if (source) {
    const safeCurrency = (CURRENCIES as readonly string[]).includes(
      source.currency,
    )
      ? (source.currency as TxFormValues["currency"])
      : defaultCurrency;
    const safeTrm = editTx && source.trm > 0 ? source.trm : rates.trm;
    return {
      type: isInflowTransaction(source) ? "income" : "expense",
      date: prefillTx ? new Date().toISOString().slice(0, 10) : source.date,
      concept: source.concept,
      categoryId: source.categoryId,
      amount: source.amount,
      currency: safeCurrency,
      trm: safeTrm,
      notes: source.notes ?? "",
      isRecurring: source.isRecurring ?? false,
      debtId: source.debtId,
      capitalAmount:
        source.capitalAmount ?? source.amount - (source.interestAmount ?? 0),
      interestAmount: source.interestAmount ?? 0,
      attachments: editTx?.attachments ?? undefined,
      accountId: source.accountId ?? null,
      titheExemption: source.titheExemption ?? null,
      actualAmount: source.accountAmount ?? null,
    };
  }
  return {
    type: "expense",
    date: new Date().toISOString().slice(0, 10),
    concept: "",
    categoryId: 0,
    amount: 0,
    currency: defaultCurrency,
    trm: rates.trm,
    notes: "",
    isRecurring: false,
    accountId: null,
    titheExemption: null,
    actualAmount: null,
  };
}
