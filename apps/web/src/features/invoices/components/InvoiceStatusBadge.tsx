import type { InvoiceStatus } from "@timeflow/shared";
import { cn } from "../../../lib/cn";
import { t } from "../../../lib/i18n";

type DisplayStatus = InvoiceStatus | "overdue";

const styles: Record<DisplayStatus, string> = {
  draft:
    "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900",
  sent: "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-900",
  paid: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900",
  cancelled:
    "bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-900 dark:text-zinc-400 dark:border-zinc-800",
  overdue:
    "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-900",
};

const dotColors: Record<DisplayStatus, string> = {
  draft: "bg-amber-500",
  sent: "bg-blue-500",
  paid: "bg-emerald-500",
  cancelled: "bg-zinc-400",
  overdue: "bg-rose-500",
};

export function displayInvoiceStatus(
  status: InvoiceStatus,
  dueDate: number | null,
  now = Date.now(),
): DisplayStatus {
  if (status === "sent" && dueDate != null && dueDate < now) return "overdue";
  return status;
}

export function InvoiceStatusBadge({
  status,
  dueDate,
}: {
  status: InvoiceStatus;
  dueDate: number | null;
}) {
  const display = displayInvoiceStatus(status, dueDate);
  const label = t.invoices.status[display];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs",
        styles[display],
      )}
    >
      <span
        className={cn("h-1.5 w-1.5 rounded-full", dotColors[display])}
        aria-hidden
      />
      {label}
    </span>
  );
}
