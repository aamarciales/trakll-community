import { useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useUser } from "@clerk/react";
import { ChevronLeft, Download, Check } from "lucide-react";
import { format, differenceInCalendarDays } from "date-fns";
import { displayLocale } from "../../lib/locale";
import { TfTopbar } from "../../components/tf/TfTopbar";
import { Badge, StatusText } from "../../components/tf/Badge";
import { formatDurationHuman } from "../../lib/format-display";
import { t } from "../../lib/i18n";
import { useClients } from "../clients/hooks/useClients";
import { useProjects } from "../projects/hooks/useProjects";
import { useTimeEntries } from "../timer/hooks/useTimer";
import { useInvoice, useUpdateInvoice } from "./hooks/useInvoices";
import { displayInvoiceStatus } from "./components/InvoiceStatusBadge";
import { InvoiceTfDocument } from "./components/InvoiceTfDocument";
import {
  computeInvoiceTaxTotals,
  formatInvoiceMoney,
  resolveInvoiceProjectName,
} from "./lib/invoice-display";

export function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useUser();
  const { data: invoice, isLoading } = useInvoice(id);
  const { data: clients = [] } = useClients();
  const { data: projects = [] } = useProjects();
  const { data: entries = [] } = useTimeEntries();
  const update = useUpdateInvoice();

  const client = clients.find((c) => c.id === invoice?.clientId);

  const projectName = useMemo(
    () =>
      invoice
        ? resolveInvoiceProjectName(invoice.lineItems, entries, projects)
        : null,
    [invoice, entries, projects],
  );

  async function setStatus(status: "sent" | "paid" | "cancelled") {
    if (!id) return;
    await update.mutateAsync({ id, body: { status } });
  }

  function handlePrint() {
    window.print();
  }

  if (isLoading || !invoice) {
    return (
      <div className="tf-body">
        <p className="text-sm text-[var(--ink-3)]">{t.common.loading}</p>
      </div>
    );
  }

  const display = displayInvoiceStatus(invoice.status, invoice.dueDate);
  const isOverdue = display === "overdue";
  const isReceivable = invoice.status === "sent";
  const badgeVariant =
    display === "paid"
      ? "rec"
      : isOverdue
        ? "stop"
        : display === "sent"
          ? "amber"
          : "mute";

  const totals = computeInvoiceTaxTotals(invoice);
  const totalHours = invoice.lineItems.reduce(
    (s, li) => s + li.quantitySeconds,
    0,
  );
  const overdueDays =
    invoice.dueDate != null && isOverdue
      ? differenceInCalendarDays(Date.now(), invoice.dueDate)
      : null;

  const subtitleStatus =
    isOverdue && overdueDays != null ? (
      <>
        {client?.name ?? "—"} ·{" "}
        <StatusText variant="stop">
          {t.invoices.overdueByDays.replace("{days}", String(overdueDays))}
        </StatusText>
      </>
    ) : (
      `${client?.name ?? "—"} · ${t.invoices.status[display]}`
    );

  const issuerEmail = user?.primaryEmailAddress?.emailAddress ?? null;
  const hasRecordedHistory =
    invoice.sentAt != null ||
    (invoice.status === "paid" && invoice.paidAt != null) ||
    (isOverdue && invoice.dueDate != null);

  return (
    <div className="tf-invoice-detail flex min-h-0 flex-1 flex-col">
      <TfTopbar
        detailTitle
        title={`${t.invoices.title.slice(0, -1)} ${invoice.number}`}
        subtitle={subtitleStatus}
        leading={
          <button
            type="button"
            className="tf-x hover shrink-0"
            style={{ width: 38, height: 38, borderRadius: 11 }}
            onClick={() => navigate("/invoices")}
            aria-label={t.invoices.back}
          >
            <ChevronLeft
              className="h-[18px] w-[18px] text-[var(--ink-2)]"
              aria-hidden
            />
          </button>
        }
        actions={
          <>
            <button
              type="button"
              className="btn btn-light hover no-print"
              onClick={handlePrint}
            >
              <Download className="h-4 w-4" aria-hidden />
              PDF
            </button>
          </>
        }
      />

      <div className="tf-body tf-detail-body scroll min-h-0 flex-1">
        <div className="min-w-0 flex-[1.6]">
          <InvoiceTfDocument
            invoice={invoice}
            client={client}
            projectName={projectName}
            issuerEmail={issuerEmail}
            overdue={isOverdue}
            timeEntries={entries}
          />
        </div>

        <aside className="no-print flex min-w-0 flex-[0.7] flex-col gap-4">
          <div className="card flex flex-col gap-3.5 p-[18px]">
            <span className="tf-section-heading">{t.invoices.statusLabel}</span>
            <span className="self-start [&_.badge]:px-3 [&_.badge]:py-1 [&_.badge]:text-xs">
              <Badge variant={badgeVariant}>{t.invoices.status[display]}</Badge>
            </span>
            {isReceivable ? (
              <button
                type="button"
                className="btn btn-dark hover w-full"
                disabled={update.isPending}
                onClick={() => void setStatus("paid")}
              >
                <Check className="h-4 w-4" aria-hidden />
                {t.invoices.markPaid}
              </button>
            ) : null}
            {invoice.status === "draft" ? (
              <button
                type="button"
                className="btn btn-dark hover lift w-full"
                disabled={update.isPending}
                onClick={() => void setStatus("sent")}
              >
                {t.invoices.send}
              </button>
            ) : null}
          </div>

          <div className="card flex flex-col gap-3 p-[18px]">
            <span className="tf-section-heading">{t.invoices.summary}</span>
            <div className="flex justify-between text-[13.5px]">
              <span className="text-[var(--ink-2)]">{t.invoices.amount}</span>
              <span className="fig font-bold">
                {formatInvoiceMoney(totals.totalCents, invoice.currency)}
              </span>
            </div>
            <div className="flex justify-between text-[13.5px]">
              <span className="text-[var(--ink-2)]">{t.invoices.hours}</span>
              <span className="fig font-semibold">
                {formatDurationHuman(totalHours)}
              </span>
            </div>
            <div className="flex justify-between text-[13.5px]">
              <span className="text-[var(--ink-2)]">{t.invoices.client}</span>
              <span className="whitespace-nowrap font-semibold">
                {client?.name ?? "—"}
              </span>
            </div>
          </div>

          {hasRecordedHistory ? (
            <div className="card flex flex-col gap-3.5 p-[18px]">
              <span className="tf-section-heading">{t.invoices.history}</span>
              {invoice.sentAt != null ? (
                <HistoryItem
                  color="var(--info)"
                  title={t.invoices.sentAt}
                  sub={format(new Date(invoice.sentAt), "d MMM · HH:mm", {
                    locale: displayLocale,
                  })}
                />
              ) : null}
              {invoice.status === "paid" && invoice.paidAt ? (
                <HistoryItem
                  color="var(--rec)"
                  title={t.invoices.status.paid}
                  sub={format(new Date(invoice.paidAt), "d MMM · HH:mm", {
                    locale: displayLocale,
                  })}
                />
              ) : null}
              {isOverdue && invoice.dueDate != null ? (
                <HistoryItem
                  color="var(--stop)"
                  title={t.invoices.overdueAt}
                  sub={format(new Date(invoice.dueDate), "d MMM", {
                    locale: displayLocale,
                  })}
                />
              ) : null}
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

function HistoryItem({
  color,
  title,
  sub,
}: {
  color: string;
  title: string;
  sub: string;
}) {
  return (
    <div className="flex gap-3">
      <span
        className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
        style={{ background: color }}
        aria-hidden
      />
      <div>
        <div className="text-[13px] font-semibold">{title}</div>
        <div className="text-[11.5px] text-[var(--ink-2)]">{sub}</div>
      </div>
    </div>
  );
}
