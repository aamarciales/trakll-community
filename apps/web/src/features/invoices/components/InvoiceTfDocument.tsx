import { format } from "date-fns";
import { displayLocale } from "../../../lib/locale";
import type { Client, InvoiceWithLineItems, TimeEntry } from "@timeflow/shared";
import { cn } from "../../../lib/cn";
import { useAppSettings } from "../../settings/hooks/useSettings";
import { t } from "../../../lib/i18n";
import {
  computeInvoiceTaxTotals,
  formatInvoiceEntryLabel,
  formatInvoiceHours,
  formatInvoiceMoney,
  formatInvoiceRate,
} from "../lib/invoice-display";

export function InvoiceTfDocument({
  invoice,
  client,
  projectName,
  issuerEmail,
  overdue,
  timeEntries = [],
}: {
  invoice: InvoiceWithLineItems;
  client: Client | undefined;
  projectName?: string | null;
  issuerEmail?: string | null;
  overdue?: boolean;
  timeEntries?: TimeEntry[];
}) {
  const settings = useAppSettings();
  const issuerName = settings.displayName || settings.businessName || "—";
  const issuerLegal = settings.businessName || issuerName;
  const issuerTax = settings.taxId || "—";
  const issuerAddress = settings.businessAddress || "—";
  const totals = computeInvoiceTaxTotals(invoice);
  const paymentDays = settings.paymentTermsDays || "30";
  const bankDetails = settings.bankAccount.trim();

  const entryById = new Map(timeEntries.map((e) => [e.id, e]));

  return (
    <article
      id="invoice-print"
      className="card min-w-0 overflow-hidden bg-white p-5 sm:p-8 lg:p-[48px] lg:px-[52px] max-lg:!rounded-[18px]"
    >
      <header className="mb-10 flex flex-wrap items-start justify-between gap-6">
        <div className="flex items-start gap-3">
          <img
            src="/issuer-logo.svg"
            alt=""
            width={46}
            height={46}
            className="h-[46px] w-[46px] shrink-0 rounded-[13px]"
          />
          <div>
            <p className="text-[17px] font-extrabold tracking-[-0.02em]">
              {issuerName}
            </p>
            <p className="text-[12.5px] text-[var(--ink-2)]">
              {settings.role || t.settings.rolePlaceholder}
            </p>
          </div>
        </div>
        <div className="text-right">
          <span className="eyebrow text-[11px]">{t.invoices.number}</span>
          <p className="fig mt-1 text-[22px] font-extrabold tracking-[-0.02em]">
            {invoice.number}
          </p>
        </div>
      </header>

      <div className="mb-9 flex flex-col gap-6 max-lg:gap-5 sm:flex-row sm:flex-wrap sm:gap-10">
        <div className="min-w-[140px] flex-1">
          <span className="eyebrow text-[10px]">{t.invoices.from}</span>
          <div className="mt-2 text-[13.5px] leading-relaxed text-[var(--ink-2)]">
            <p className="font-semibold text-[var(--ink)]">{issuerLegal}</p>
            <p>NIF {issuerTax}</p>
            <p className="whitespace-pre-wrap">{issuerAddress}</p>
            {issuerEmail ? <p>{issuerEmail}</p> : null}
          </div>
        </div>
        <div className="min-w-[140px] flex-1">
          <span className="eyebrow text-[10px]">{t.invoices.billedTo}</span>
          <div className="mt-2 text-[13.5px] leading-relaxed text-[var(--ink-2)]">
            <p className="font-semibold text-[var(--ink)]">
              {client?.name ?? "—"}
            </p>
            {client?.email ? <p>{client.email}</p> : null}
            {client?.address ? (
              <p className="whitespace-pre-wrap">{client.address}</p>
            ) : null}
          </div>
        </div>
        <div className="min-w-0 w-full sm:max-w-[280px] sm:flex-[0.9]">
          <MetaRow
            label={t.invoices.emission}
            value={format(new Date(invoice.issueDate), "d MMM yyyy", {
              locale: displayLocale,
            })}
            numeric
          />
          {invoice.dueDate ? (
            <MetaRow
              label={t.invoices.dueDate}
              value={format(new Date(invoice.dueDate), "d MMM yyyy", {
                locale: displayLocale,
              })}
              valueClassName={overdue ? "text-[var(--stop)]" : undefined}
              numeric
            />
          ) : null}
          {projectName ? (
            <MetaRow
              label={t.invoices.project}
              value={projectName}
              valueClassName="font-semibold text-[var(--ink)]"
              wrap
            />
          ) : null}
        </div>
      </div>

      <div className="tf-table-wrap mb-2 max-lg:mx-0 max-lg:overflow-visible max-lg:px-0">
        <table className="tf-table tf-table-doc tf-table-compact w-full max-lg:min-w-0 max-lg:table-fixed">
          <thead>
            <tr>
              <th>{t.invoices.lineDescription}</th>
              <th className="num">{t.invoices.hours}</th>
              <th className="num">{t.invoices.rate}</th>
              <th className="num">{t.invoices.amount}</th>
            </tr>
          </thead>
          <tbody>
            {invoice.lineItems.map((li) => {
              const entry = li.sourceTimeEntryId
                ? entryById.get(li.sourceTimeEntryId)
                : undefined;
              return (
                <tr key={li.id}>
                  <td>
                    <div className="whitespace-pre-wrap text-[13px] leading-relaxed">
                      {formatInvoiceEntryLabel(li, entry)}
                    </div>
                  </td>
                  <td className="num fig">
                    {formatInvoiceHours(li.quantitySeconds)}
                  </td>
                  <td className="num fig">
                    {formatInvoiceRate(li.unitRateCents, invoice.currency)}
                  </td>
                  <td className="num fig font-semibold">
                    {formatInvoiceMoney(li.amountCents, invoice.currency)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-6 flex justify-end">
        <div className="w-full max-w-[340px]">
          {totals.taxesEnabled ? (
            <>
              <TotalRow
                label={t.invoices.taxBase}
                value={formatInvoiceMoney(totals.baseCents, invoice.currency)}
              />
              {totals.vatPercent > 0 ? (
                <TotalRow
                  label={`${t.settings.vat} (${totals.vatPercent}%)`}
                  value={formatInvoiceMoney(totals.vatCents, invoice.currency)}
                />
              ) : null}
              {totals.irpfPercent > 0 ? (
                <TotalRow
                  label={`${t.settings.irpf} (−${totals.irpfPercent}%)`}
                  value={`−${formatInvoiceMoney(totals.irpfCents, invoice.currency)}`}
                />
              ) : null}
            </>
          ) : null}
          <div className="my-2 h-px bg-[var(--line)]" />
          <div className="flex items-baseline justify-between py-1">
            <span className="text-[15px] font-bold">{t.invoices.total}</span>
            <span className="fig text-[22px] font-extrabold tracking-[-0.02em]">
              {formatInvoiceMoney(totals.totalCents, invoice.currency)}
            </span>
          </div>
        </div>
      </div>

      <div className="my-9 h-px bg-[var(--line)]" />

      <div>
        <span className="eyebrow text-[10px]">{t.invoices.paymentMethod}</span>
        <p className="mt-2 whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ink-2)]">
          {bankDetails || t.invoices.paymentTransfer}
        </p>
        <p className="mt-2 text-[13px] text-[var(--ink-2)]">
          {t.invoices.paymentTermsNote.replace("{days}", paymentDays)}
        </p>
      </div>

      {invoice.notes ? (
        <div className="mt-6">
          <span className="eyebrow text-[10px]">{t.invoices.notes}</span>
          <p className="mt-2 whitespace-pre-wrap text-[13px] text-[var(--ink-2)]">
            {invoice.notes}
          </p>
        </div>
      ) : null}
    </article>
  );
}

function MetaRow({
  label,
  value,
  valueClassName,
  wrap,
}: {
  label: string;
  value: string;
  valueClassName?: string;
  /** Short date/amount values — tabular nums, no wrap. */
  numeric?: boolean;
  /** Long text (e.g. project list) — wraps inside the card. */
  wrap?: boolean;
}) {
  return (
    <div
      className={cn(
        "mb-2.5 flex gap-x-3 gap-y-0.5 text-[13px]",
        wrap
          ? "flex-col"
          : "flex-col sm:flex-row sm:items-baseline sm:justify-between",
      )}
    >
      <span className="shrink-0 text-[var(--ink-2)]">{label}</span>
      <span
        className={cn(
          "min-w-0 font-semibold",
          wrap ? "break-words leading-snug" : "fig sm:text-right",
          valueClassName,
        )}
      >
        {value}
      </span>
    </div>
  );
}

function TotalRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between py-1.5 text-[13.5px]">
      <span className="whitespace-nowrap text-[var(--ink-2)]">{label}</span>
      <span className="fig font-semibold">{value}</span>
    </div>
  );
}
