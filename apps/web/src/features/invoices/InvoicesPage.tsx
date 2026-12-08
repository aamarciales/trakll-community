import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { safeFormat } from "../../lib/safe-format";
import { Plus, Trash2 } from "lucide-react";
import type { InvoiceStatus } from "@timeflow/shared";
import { TfTopbar } from "../../components/tf/TfTopbar";
import { TfModal } from "../../components/tf/TfModal";
import { Segmented } from "../../components/tf/Segmented";
import { Glyph } from "../../components/tf/Glyph";
import { Badge } from "../../components/tf/Badge";
import { formatMoneyExact } from "../../lib/format-display";
import { exactAmountsLabel, invoiceAmounts } from "../../lib/invoice-totals";
import { t } from "../../lib/i18n";
import { useClients } from "../clients/hooks/useClients";
import { useDeleteInvoices, useInvoices } from "./hooks/useInvoices";
import { InvoiceBuilderModal } from "./components/InvoiceBuilderModal";

type Filter = "all" | "draft" | "sent" | "paid";

function statusBadge(
  status: InvoiceStatus,
  dueDate: number | null,
  now: number,
): {
  variant: "rec" | "amber" | "stop" | "mute";
  label: string;
} {
  const overdue = status === "sent" && dueDate != null && dueDate < now;
  if (status === "paid")
    return { variant: "rec", label: t.invoices.status.paid };
  if (overdue) return { variant: "stop", label: t.invoices.status.overdue };
  switch (status) {
    case "sent":
      return { variant: "amber", label: t.invoices.status.sent };
    case "draft":
      return { variant: "mute", label: t.invoices.status.draft };
    case "cancelled":
      return { variant: "mute", label: t.invoices.status.cancelled };
    default:
      return { variant: "mute", label: status };
  }
}

export function InvoicesPage() {
  const navigate = useNavigate();
  const { data: clients = [] } = useClients();
  const invoiceQuery = useInvoices();
  const { data: invoices = [], isLoading, isError } = invoiceQuery;
  const deleteInvoices = useDeleteInvoices();
  const [filter, setFilter] = useState<Filter>("all");
  const [builderOpen, setBuilderOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [deleteOpen, setDeleteOpen] = useState(false);

  const filtered = invoices.filter((inv) => {
    if (filter === "all") return true;
    if (filter === "draft") return inv.status === "draft";
    if (filter === "sent") return inv.status === "sent";
    if (filter === "paid") return inv.status === "paid";
    return true;
  });

  const now = Date.now();
  const sent = invoices.filter((invoice) => invoice.status === "sent");
  const overdue = sent.filter(
    (invoice) => invoice.dueDate != null && invoice.dueDate < now,
  );
  const paid = invoices.filter((invoice) => invoice.status === "paid");
  const drafts = invoices.filter((invoice) => invoice.status === "draft");
  const currencies = invoices.map((invoice) => invoice.currency);
  const moneyLabel = (rows: typeof invoices) =>
    exactAmountsLabel(invoiceAmounts(rows), currencies);

  const clientById = useMemo(
    () => new Map(clients.map((c) => [c.id, c])),
    [clients],
  );

  const filteredIds = useMemo(() => filtered.map((inv) => inv.id), [filtered]);
  const allFilteredSelected =
    filteredIds.length > 0 && filteredIds.every((id) => selected.has(id));
  const someFilteredSelected = filteredIds.some((id) => selected.has(id));

  function toggleOne(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAllFiltered() {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        for (const id of filteredIds) next.delete(id);
      } else {
        for (const id of filteredIds) next.add(id);
      }
      return next;
    });
  }

  async function confirmDelete() {
    const ids = [...selected];
    if (ids.length === 0) return;
    await deleteInvoices.mutateAsync(ids);
    setSelected(new Set());
    setDeleteOpen(false);
  }

  const selectedCount = selected.size;
  const invoiceNoun = (n: number) =>
    n === 1 ? t.foco.invoice : t.foco.invoices;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <TfTopbar
        title={t.nav.invoices}
        subtitle={t.billing.invoicesHelp}
        actions={
          <>
            {selectedCount > 0 ? (
              <button
                type="button"
                className="btn btn-light hover"
                disabled={deleteInvoices.isPending}
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="h-4 w-4" aria-hidden />
                {t.invoices.deleteSelected} ({selectedCount})
              </button>
            ) : null}

            <button
              type="button"
              className="btn btn-dark hover lift"
              onClick={() => setBuilderOpen(true)}
            >
              <Plus className="h-4 w-4" aria-hidden />
              {t.invoices.builder}
            </button>
          </>
        }
      />

      <div className="tf-body scroll flex-1">
        <div className="tf-toolbar">
          <Segmented
            value={filter}
            onChange={(v) => setFilter(v as Filter)}
            options={[
              { id: "all", label: t.projects.filterAll },
              { id: "draft", label: t.invoices.status.draft },
              { id: "sent", label: t.invoices.status.sent },
              { id: "paid", label: t.invoices.status.paid },
            ]}
          />
        </div>
        <p className="tf-metric-note">
          {t.billing.historyHelp} {t.billing.amountExplanation}{" "}
          <Link className="underline" to="/projects">
            {t.billing.openProjects}
          </Link>
        </p>
        {!isLoading && !isError ? (
          <div className="tf-summary-strip">
            <SummaryTile
              label={t.billing.outstanding}
              value={moneyLabel(sent)}
              sub={`${sent.length} ${invoiceNoun(sent.length)} · ${t.billing.outstandingHelp}`}
              accent="amber"
            />
            <SummaryTile
              label={t.billing.overdue}
              value={moneyLabel(overdue)}
              sub={t.billing.overdueHelp}
              accent={overdue.length ? "stop" : undefined}
            />
            <SummaryTile
              label={t.billing.collected}
              value={moneyLabel(paid)}
              sub={`${t.billing.allHistory} · ${t.billing.collectedHelp}`}
              accent="rec"
            />
            <SummaryTile
              label={t.billing.drafts}
              value={moneyLabel(drafts)}
              sub={`${drafts.length} ${invoiceNoun(drafts.length)} · ${t.billing.draftHelp}`}
            />
          </div>
        ) : null}

        <div className="card px-2 pb-2 pt-4">
          {isError ? (
            <p role="alert">
              {t.billing.loadError}{" "}
              <button
                className="btn btn-light"
                onClick={() => void invoiceQuery.refetch()}
              >
                {t.billing.retry}
              </button>
            </p>
          ) : isLoading ? (
            <p className="px-4 text-sm text-[var(--ink-3)]">
              {t.common.loading}
            </p>
          ) : filtered.length === 0 ? (
            <p className="px-4 text-sm text-[var(--ink-3)]">
              {t.invoices.empty}
            </p>
          ) : (
            <div className="tf-table-wrap">
              <table className="tf-table tf-table-interactive tf-invoice-table">
                <colgroup>
                  <col style={{ width: 64 }} />
                  <col style={{ width: 120 }} />
                  <col />
                  <col style={{ width: 140 }} />
                  <col style={{ width: 145 }} />
                  <col style={{ width: 120 }} />
                </colgroup>
                <thead>
                  <tr>
                    <th className="w-10" style={{ paddingLeft: 14 }}>
                      <label className="tf-invoice-select">
                        <input
                          type="checkbox"
                          className="tf-checkbox"
                          checked={allFilteredSelected}
                          ref={(el) => {
                            if (el)
                              el.indeterminate =
                                someFilteredSelected && !allFilteredSelected;
                          }}
                          onChange={toggleAllFiltered}
                          aria-label={t.invoices.selectAll}
                        />
                        <span className="tf-select-all-caption">
                          {t.invoices.selectAll}
                        </span>
                      </label>
                    </th>
                    <th>{t.invoices.title.slice(0, -1)}</th>
                    <th>{t.invoices.client}</th>
                    <th>{t.invoices.emission}</th>
                    <th className="num">{t.invoices.amount}</th>
                    <th style={{ textAlign: "right", paddingRight: 24 }}>
                      {t.invoices.statusLabel}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((inv) => {
                    const client = clientById.get(inv.clientId);
                    const st = statusBadge(inv.status, inv.dueDate, now);
                    const isSelected = selected.has(inv.id);
                    return (
                      <tr
                        key={inv.id}
                        data-selected={isSelected || undefined}
                        onClick={() => navigate(`/invoices/${inv.id}`)}
                        onKeyDown={(e) => {
                          if (e.target !== e.currentTarget) return;
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            navigate(`/invoices/${inv.id}`);
                          }
                        }}
                        tabIndex={0}
                        role="link"
                        aria-label={`${t.invoices.title.slice(0, -1)} ${inv.number}`}
                      >
                        <td
                          style={{ paddingLeft: 14 }}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <label className="tf-invoice-select">
                            <input
                              type="checkbox"
                              className="tf-checkbox"
                              checked={isSelected}
                              onChange={() => toggleOne(inv.id)}
                              onClick={(e) => e.stopPropagation()}
                              aria-label={t.invoices.selectInvoice.replace(
                                "{number}",
                                inv.number,
                              )}
                            />
                          </label>
                        </td>
                        <td>
                          <span className="fig font-bold">{inv.number}</span>
                        </td>
                        <td>
                          <div className="tf-invoice-client flex items-center gap-2">
                            {client ? (
                              <Glyph
                                label={client.name}
                                color="#6B6B70"
                                size={26}
                                radius={8}
                              />
                            ) : null}
                            <span>{client?.name ?? "—"}</span>
                          </div>
                        </td>
                        <td className="fig text-[var(--ink-2)]">
                          {safeFormat(inv.issueDate, "d MMM yyyy")}
                        </td>
                        <td className="num fig font-bold">
                          {formatMoneyExact(inv.totalCents, inv.currency)}{" "}
                          <small>{inv.currency}</small>
                        </td>
                        <td style={{ textAlign: "right", paddingRight: 24 }}>
                          <Badge variant={st.variant}>{st.label}</Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <InvoiceBuilderModal
        open={builderOpen}
        onClose={() => setBuilderOpen(false)}
      />

      <TfModal
        open={deleteOpen}
        title={t.invoices.deleteConfirmTitle}
        onClose={() => setDeleteOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-light hover"
              onClick={() => setDeleteOpen(false)}
            >
              {t.common.cancel}
            </button>
            <button
              type="button"
              className="btn btn-dark hover"
              disabled={deleteInvoices.isPending}
              onClick={() => void confirmDelete()}
            >
              {t.common.delete} ({selectedCount})
            </button>
          </>
        }
      >
        <p className="text-[14px] leading-relaxed text-[var(--ink-2)]">
          {t.invoices.deleteConfirmBody}
        </p>
      </TfModal>
    </div>
  );
}

function SummaryTile({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: "amber" | "stop" | "rec";
}) {
  const color =
    accent === "amber"
      ? "var(--amber)"
      : accent === "stop"
        ? "var(--stop)"
        : accent === "rec"
          ? "var(--rec)"
          : "var(--ink)";
  return (
    <div className="card px-[18px] py-4">
      <span className="eyebrow text-[10px]">{label}</span>
      <p className="fig mt-2 text-[22px] font-extrabold" style={{ color }}>
        {value}
      </p>
      {sub ? (
        <p className="mt-0.5 text-[11.5px] text-[var(--ink-2)]">{sub}</p>
      ) : null}
    </div>
  );
}
