import { format, parseISO } from "date-fns";
import { displayLocale } from "../../lib/locale";
import {
  ShoppingCart,
  Utensils,
  Car,
  Globe,
  HeartPulse,
  BookOpen,
  Home,
  Shield,
  Heart,
  CreditCard,
  FileText,
  MoreHorizontal,
  Briefcase,
  Wallet,
  PlusCircle,
  ArrowRightLeft,
  Landmark,
  Percent,
  RotateCw,
  Pencil,
  Trash2,
  FileSearch,
  Copy,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Money } from "@finance/components/common/Money";
import { displayTransactionConcept } from "@finance/lib/category-display";
import { EmptyState } from "@finance/components/common/EmptyState";
import type { EnrichedTransaction } from "@finance/hooks/useTransactions";
import { formatTRM } from "@finance/lib/format";
import { getTxEquivalent } from "@finance/lib/tx-equivalent";
import { isInflowTransaction } from "@finance/lib/tx-polarity";
import { displayCategoryName } from "@finance/lib/category-display";
import { useOpenAuthenticatedFile } from "@finance/hooks/useAuthenticatedFile";
import { useT } from "../../../../lib/i18n";

const ICON_MAP: Record<string, LucideIcon> = {
  "shopping-cart": ShoppingCart,
  utensils: Utensils,
  car: Car,
  globe: Globe,
  "heart-pulse": HeartPulse,
  "book-open": BookOpen,
  home: Home,
  shield: Shield,
  heart: Heart,
  "credit-card": CreditCard,
  "file-text": FileText,
  "more-horizontal": MoreHorizontal,
  briefcase: Briefcase,
  wallet: Wallet,
  "plus-circle": PlusCircle,
  "arrow-right-left": ArrowRightLeft,
  landmark: Landmark,
  percent: Percent,
};

interface TransactionsTableProps {
  transactions: EnrichedTransaction[];
  onEdit: (tx: EnrichedTransaction) => void;
  onDelete: (tx: EnrichedTransaction) => void;
  onDuplicate: (tx: EnrichedTransaction) => void;
  onViewInvoice?: (invoiceId: number) => void;
}

export function TransactionsTable({
  transactions,
  onEdit,
  onDelete,
  onDuplicate,
  onViewInvoice,
}: TransactionsTableProps) {
  const f = useT().finance;
  const c = f.common;

  if (transactions.length === 0) {
    return (
      <EmptyState
        title={f.transactions.noTransactions}
        description={f.transactions.noTransactionsHint}
      />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="pt-transactions-table w-full text-left text-sm">
        <colgroup>
          <col className="pt-tx-date" />
          <col />
          <col className="pt-tx-amount" />
          <col className="pt-tx-evidence" />
          <col className="pt-tx-actions" />
        </colgroup>
        <thead>
          <tr className="border-b border-border text-[11px] uppercase tracking-[0.08em] text-text-faint">
            <th className="px-4 py-2.5 font-medium">{c.date}</th>
            <th className="px-4 py-2.5 font-medium">{c.description}</th>
            <th className="px-4 py-2.5 text-right font-medium">{c.amount}</th>
            <th className="px-4 py-2.5 text-right font-medium">
              {f.transactions.invoice}
            </th>
            <th className="px-4 py-2.5 text-right font-medium">{c.actions}</th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((tx) => (
            <TxRow
              key={tx.id}
              tx={tx}
              labels={{
                viewInvoice: f.transactions.viewInvoice,
                edit: c.edit,
                duplicate: c.duplicate,
                delete: c.delete,
              }}
              onEdit={onEdit}
              onDelete={onDelete}
              onDuplicate={onDuplicate}
              onViewInvoice={onViewInvoice}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TxRow({
  tx,
  labels,
  onEdit,
  onDelete,
  onDuplicate,
  onViewInvoice,
}: {
  tx: EnrichedTransaction;
  labels: {
    viewInvoice: string;
    edit: string;
    duplicate: string;
    delete: string;
  };
  onEdit: (tx: EnrichedTransaction) => void;
  onDelete: (tx: EnrichedTransaction) => void;
  onDuplicate: (tx: EnrichedTransaction) => void;
  onViewInvoice?: (invoiceId: number) => void;
}) {
  const f = useT().finance;
  const typeLabel =
    tx.type === "transfer"
      ? f.common.transfer
      : tx.type === "debt_payment"
        ? f.common.debtPayment
        : tx.type === "income"
          ? f.common.income
          : f.common.expense;
  const isInflow = isInflowTransaction(tx);
  const openFile = useOpenAuthenticatedFile();
  const attachmentUrl = tx.attachments?.[0];

  let dateLabel = "—";
  if (tx.date) {
    const d = parseISO(tx.date);
    if (!isNaN(d.getTime())) {
      dateLabel = format(d, "dd MMM", { locale: displayLocale });
    }
  }

  const CategoryIcon = ICON_MAP[tx.category.icon];

  const equivalent = getTxEquivalent(tx, "USD");

  return (
    <tr className="group border-b border-border last:border-b-0 transition-colors hover:bg-surface-2/60">
      <td data-cell="date" className="font-mono text-xs text-text-muted">
        {dateLabel}
      </td>
      <td data-cell="description">
        <p className="font-medium break-words">
          {displayTransactionConcept(tx.concept)}
        </p>
        <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs text-text-muted">
          {CategoryIcon && (
            <CategoryIcon
              className="h-3.5 w-3.5 shrink-0"
              style={{ color: tx.category.color }}
            />
          )}
          <span>
            {displayCategoryName(tx.category.name, tx.category.isSystem)}
          </span>
          <span aria-hidden>·</span>
          <span>{typeLabel}</span>
          {tx.isRecurring && (
            <RotateCw
              className="h-3 w-3 text-text-faint"
              aria-label={f.transactions.tabs.recurring}
            />
          )}
        </div>
      </td>
      <td data-cell="amount" className="text-right whitespace-nowrap">
        <Money
          amount={isInflow ? tx.amount : -tx.amount}
          currency={tx.currency}
          variant="tabular"
          className={isInflow ? "text-rec" : "text-danger-strong"}
        />
        {equivalent && (
          <div className="mt-1 text-xs text-text-muted">
            <Money
              amount={isInflow ? equivalent.amount : -equivalent.amount}
              currency={equivalent.currency}
              variant="tabular"
              className="text-xs text-text-muted"
            />
          </div>
        )}
        <span className="block font-mono text-[11px] text-text-muted mt-0.5">
          TRM {formatTRM(tx.trm)}
        </span>
      </td>
      <td data-cell="evidence" className="text-right">
        {tx.invoiceId ? (
          <button
            type="button"
            onClick={() => onViewInvoice?.(tx.invoiceId!)}
            className="inline-flex min-h-11 items-center gap-1 text-xs text-text-muted hover:text-text"
          >
            <FileSearch className="h-3 w-3" /> {labels.viewInvoice}
          </button>
        ) : attachmentUrl ? (
          <button
            type="button"
            onClick={() => void openFile(attachmentUrl)}
            className="inline-flex min-h-11 items-center gap-1 text-xs text-text-muted hover:text-text"
          >
            <FileSearch className="h-3 w-3" /> {labels.viewInvoice}
          </button>
        ) : null}
      </td>
      <td data-cell="actions" className="text-right">
        <span className="inline-flex items-center justify-end gap-1">
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-btn)] text-text-muted hover:bg-surface-2 hover:text-text"
            onClick={() => onEdit(tx)}
            aria-label={labels.edit}
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-btn)] text-text-muted hover:bg-surface-2 hover:text-text"
            onClick={() => onDuplicate(tx)}
            aria-label={labels.duplicate}
          >
            <Copy className="h-4 w-4" />
          </button>
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-btn)] text-text-muted hover:bg-surface-2 hover:text-text"
            onClick={() => onDelete(tx)}
            aria-label={labels.delete}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </span>
      </td>
    </tr>
  );
}
