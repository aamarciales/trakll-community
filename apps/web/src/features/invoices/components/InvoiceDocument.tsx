import { format } from "date-fns";
import { displayLocale } from "../../../lib/locale";
import type { Client, InvoiceWithLineItems } from "@timeflow/shared";
import { formatDuration, formatMoney } from "../../../lib/money";
import { t } from "../../../lib/i18n";
import { InvoiceStatusBadge } from "./InvoiceStatusBadge";

export function InvoiceDocument({
  invoice,
  client,
  showActions = true,
  onPrint,
  actions,
}: {
  invoice: InvoiceWithLineItems;
  client: Client | undefined;
  showActions?: boolean;
  onPrint?: () => void;
  actions?: React.ReactNode;
}) {
  return (
    <article className="space-y-6" id="invoice-print">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wide text-zinc-500">
            {t.invoices.number}
          </p>
          <h1 className="text-2xl font-medium font-mono tnum text-balance">
            {invoice.number}
          </h1>
          <div className="mt-2">
            <InvoiceStatusBadge
              status={invoice.status}
              dueDate={invoice.dueDate}
            />
          </div>
        </div>
        {showActions ? (
          <div className="no-print flex flex-wrap gap-2">{actions}</div>
        ) : null}
      </header>

      <div className="grid gap-6 sm:grid-cols-2 text-sm">
        <div>
          <p className="text-xs text-zinc-500">{t.invoices.billedTo}</p>
          <p className="font-medium">{client?.name ?? "—"}</p>
          {client?.email ? (
            <p className="text-zinc-600 dark:text-zinc-400">{client.email}</p>
          ) : null}
          {client?.address ? (
            <p className="text-zinc-600 dark:text-zinc-400 whitespace-pre-wrap">
              {client.address}
            </p>
          ) : null}
        </div>
        <div className="space-y-1 sm:text-right">
          <p>
            <span className="text-zinc-500">{t.invoices.issueDate}: </span>
            {format(new Date(invoice.issueDate), "d MMM yyyy", {
              locale: displayLocale,
            })}
          </p>
          {invoice.dueDate ? (
            <p>
              <span className="text-zinc-500">{t.invoices.dueDate}: </span>
              {format(new Date(invoice.dueDate), "d MMM yyyy", {
                locale: displayLocale,
              })}
            </p>
          ) : null}
          {invoice.paidAt ? (
            <p>
              <span className="text-zinc-500">{t.invoices.paidAt}: </span>
              {format(new Date(invoice.paidAt), "d MMM yyyy", {
                locale: displayLocale,
              })}
            </p>
          ) : null}
        </div>
      </div>

      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-zinc-200 dark:border-zinc-800 text-left text-zinc-500">
            <th className="py-2 font-normal">{t.invoices.lineDescription}</th>
            <th className="py-2 font-normal text-right">
              {t.invoices.quantity}
            </th>
            <th className="py-2 font-normal text-right">{t.invoices.rate}</th>
            <th className="py-2 font-normal text-right">{t.invoices.amount}</th>
          </tr>
        </thead>
        <tbody>
          {invoice.lineItems.map((li) => (
            <tr
              key={li.id}
              className="border-b border-zinc-200 dark:border-zinc-800"
            >
              <td className="py-3">{li.description}</td>
              <td className="py-3 text-right font-mono tnum">
                {formatDuration(li.quantitySeconds)}
              </td>
              <td className="py-3 text-right font-mono tnum">
                {formatMoney(li.unitRateCents, invoice.currency)}
              </td>
              <td className="py-3 text-right font-mono tnum">
                {formatMoney(li.amountCents, invoice.currency)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex justify-end">
        <p className="text-sm">
          <span className="text-zinc-500">{t.invoices.subtotal}: </span>
          <span className="font-mono tnum text-lg font-medium">
            {formatMoney(invoice.totalCents, invoice.currency)}
          </span>
        </p>
      </div>

      {invoice.notes ? (
        <div className="text-sm">
          <p className="text-xs text-zinc-500">{t.invoices.notes}</p>
          <p className="whitespace-pre-wrap">{invoice.notes}</p>
        </div>
      ) : null}

      {showActions && onPrint ? (
        <div className="no-print">
          <button
            type="button"
            className="text-sm text-zinc-600 underline hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            onClick={onPrint}
          >
            {t.invoices.print}
          </button>
        </div>
      ) : null}
    </article>
  );
}
