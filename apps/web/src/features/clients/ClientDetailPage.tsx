import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ChevronLeft, FileText, Pencil } from "lucide-react";
import { CURRENCIES, type ClientCreate } from "@timeflow/shared";
import { format } from "date-fns";
import { displayLocale } from "../../lib/locale";
import { TfTopbar } from "../../components/tf/TfTopbar";
import { TfModal } from "../../components/tf/TfModal";
import { StatCard } from "../../components/tf/StatCard";
import { Badge } from "../../components/tf/Badge";
import {
  formatDurationHuman,
  formatMoneyExact,
  formatRatePerHour,
} from "../../lib/format-display";
import { workByProject } from "../../lib/project-stats";
import {
  WorkPeriodControl,
  useWorkPeriod,
  workPeriodLabel,
} from "../../components/tf/WorkPeriodControl";
import { entriesInWorkPeriod } from "../../lib/work-period";
import { exactAmountsLabel, invoiceAmounts } from "../../lib/invoice-totals";
import { ProjectCard } from "../projects/components/ProjectCard";
import { t } from "../../lib/i18n";
import { useClients, useUpdateClient } from "./hooks/useClients";
import { useProjects } from "../projects/hooks/useProjects";
import { useInvoices } from "../invoices/hooks/useInvoices";
import { useTimeEntries } from "../timer/hooks/useTimer";
import { displayInvoiceStatus } from "../invoices/components/InvoiceStatusBadge";

const CLIENT_COLORS = ["#C96442", "#B07F2A", "#3D9A70", "#8B6DD0"];

function clientColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return CLIENT_COLORS[Math.abs(h) % CLIENT_COLORS.length]!;
}

export function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const clientQuery = useClients();
  const { data: clients = [] } = clientQuery;
  const projectQuery = useProjects();
  const { data: projects = [] } = projectQuery;
  const invoiceQuery = useInvoices();
  const { data: invoices = [] } = invoiceQuery;
  const update = useUpdateClient();

  const [period, setPeriod] = useWorkPeriod();
  const entryQuery = useTimeEntries();
  const { data: entries = [] } = entryQuery;

  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    address: "",
    currency: "USD" as const,
  });

  const client = clients.find((c) => c.id === id);

  const clientProjects = useMemo(
    () => projects.filter((p) => p.clientId === id),
    [projects, id],
  );

  const clientInvoices = useMemo(
    () =>
      invoices
        .filter((i) => i.clientId === id)
        .sort((a, b) => b.issueDate - a.issueDate),
    [invoices, id],
  );

  const work = useMemo(
    () => workByProject(entriesInWorkPeriod(entries, period)),
    [entries, period],
  );
  const totalSeconds = clientProjects.reduce(
    (sum, project) => sum + (work.get(project.id)?.seconds ?? 0),
    0,
  );
  const unbilled = clientProjects.reduce(
    (sum, project) => sum + (work.get(project.id)?.unbilledCents ?? 0),
    0,
  );
  const paid = clientInvoices.filter((invoice) => invoice.status === "paid");
  const sent = clientInvoices.filter((invoice) => invoice.status === "sent");

  const queries = [projectQuery, clientQuery, entryQuery, invoiceQuery];
  if (queries.some((query) => query.isError))
    return (
      <div className="tf-body" role="alert">
        {t.billing.loadError}{" "}
        <button
          className="btn btn-light"
          onClick={() => queries.forEach((query) => void query.refetch())}
        >
          {t.billing.retry}
        </button>
      </div>
    );
  if (queries.some((query) => query.isLoading))
    return <div className="tf-body">{t.common.loading}</div>;

  if (!client) {
    return (
      <div className="tf-body">
        <p className="text-sm text-[var(--ink-3)]">{t.common.loading}</p>
        <Link to="/clients" className="text-sm text-[var(--ink)] underline">
          {t.nav.clients}
        </Link>
      </div>
    );
  }

  const color = clientColor(client.name);
  const sinceLabel = format(new Date(client.createdAt), "MMM yyyy", {
    locale: displayLocale,
  });
  const avgRateCents =
    clientProjects.length > 0
      ? Math.round(
          clientProjects.reduce((s, p) => s + p.hourlyRateCents, 0) /
            clientProjects.length,
        )
      : null;

  function openEdit() {
    setForm({
      name: client!.name,
      email: client!.email ?? "",
      address: client!.address ?? "",
      currency: client!.currency as typeof form.currency,
    });
    setEditOpen(true);
  }

  async function handleSave() {
    if (!client || !form.name.trim()) return;
    const body: ClientCreate = {
      name: form.name.trim(),
      currency: form.currency,
      ...(form.email.trim() ? { email: form.email.trim() } : {}),
      ...(form.address.trim() ? { address: form.address.trim() } : {}),
    };
    await update.mutateAsync({ id: client.id, body });
    setEditOpen(false);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <TfTopbar
        detailTitle
        title={client.name}
        subtitle={`${t.clientDetail.since} ${sinceLabel}`}
        titleGlyph={{ label: client.name, color }}
        titleStatus={{ variant: "rec", label: t.foco.active }}
        leading={
          <button
            type="button"
            className="tf-x hover shrink-0"
            style={{ width: 38, height: 38, borderRadius: 11 }}
            onClick={() => navigate(`/clients?period=${period}`)}
            aria-label={t.common.back}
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
              className="btn btn-light hover"
              onClick={openEdit}
            >
              <Pencil className="h-4 w-4" aria-hidden />
              {t.common.edit}
            </button>
            <button
              type="button"
              className="btn btn-dark hover lift"
              onClick={() =>
                navigate("/invoices", { state: { clientId: client.id } })
              }
            >
              <FileText className="h-4 w-4" aria-hidden />
              {t.clientDetail.newInvoice}
            </button>
          </>
        }
      />

      <div className="tf-body tf-detail-body scroll min-h-0 flex-1">
        <div className="flex min-w-0 flex-[1.5] flex-col gap-4">
          <WorkPeriodControl period={period} onChange={setPeriod} />
          <p className="tf-metric-note">{t.billing.clientPeriodHelp}</p>
          <div className="tf-summary-strip tf-detail-summary">
            <StatCard
              label={t.billing.unbilled}
              value={`${formatMoneyExact(unbilled, client.currency)} ${client.currency}`}
              sub={workPeriodLabel(period)}
              accent="amber"
            />
            <StatCard
              label={t.billing.tracked}
              value={formatDurationHuman(totalSeconds)}
              sub={workPeriodLabel(period)}
            />
            <StatCard
              label={t.billing.outstanding}
              value={exactAmountsLabel(invoiceAmounts(sent), [client.currency])}
              sub={t.billing.allHistory}
            />
            <StatCard
              label={t.billing.collected}
              value={exactAmountsLabel(invoiceAmounts(paid), [client.currency])}
              sub={t.billing.allHistory}
            />
          </div>

          <div>
            <span className="tf-section-heading">
              {t.billing.workBreakdown}
            </span>
            <div className="mt-3.5 flex flex-col gap-2.5">
              {clientProjects.length === 0 ? (
                <p className="text-sm text-[var(--ink-3)]">
                  {t.clientDetail.noProjects}
                </p>
              ) : (
                clientProjects.map((project) => (
                  <ProjectCard
                    key={project.id}
                    project={project}
                    period={period}
                    seconds={work.get(project.id)?.seconds ?? 0}
                    earnedCents={work.get(project.id)?.billableCents ?? 0}
                    unbilledCents={work.get(project.id)?.unbilledCents ?? 0}
                    unbilledSeconds={work.get(project.id)?.unbilledSeconds ?? 0}
                    isRunning={false}
                  />
                ))
              )}
            </div>
          </div>

          <div className="card px-[18px] pb-1.5 pt-[18px]">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="tf-section-heading">
                {t.billing.collectionTitle}
              </span>
              <Link
                to="/invoices"
                className="hover rounded-[7px] px-1 py-0.5 text-xs font-semibold text-[var(--ink)]"
              >
                {t.clientDetail.viewAll}
              </Link>
            </div>
            {clientInvoices.length === 0 ? (
              <p className="pb-4 text-sm text-[var(--ink-3)]">
                {t.clientDetail.noInvoices}
              </p>
            ) : (
              <table className="tf-table tf-client-invoices">
                <tbody>
                  {clientInvoices.slice(0, 6).map((inv) => {
                    const display = displayInvoiceStatus(
                      inv.status,
                      inv.dueDate,
                    );
                    const badgeVariant =
                      display === "paid"
                        ? "rec"
                        : display === "overdue"
                          ? "stop"
                          : display === "sent"
                            ? "amber"
                            : "mute";
                    return (
                      <tr
                        key={inv.id}
                        className="cursor-pointer"
                        role="link"
                        tabIndex={0}
                        aria-label={`${t.invoices.title.slice(0, -1)} ${inv.number}`}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            navigate(`/invoices/${inv.id}`);
                          }
                        }}
                        onClick={() => navigate(`/invoices/${inv.id}`)}
                      >
                        <td style={{ width: "22%" }}>
                          <span className="fig font-bold">{inv.number}</span>
                        </td>
                        <td className="fig text-[var(--ink-2)]">
                          {format(new Date(inv.issueDate), "d MMM", {
                            locale: displayLocale,
                          })}
                        </td>
                        <td className="num font-bold">
                          {formatMoneyExact(inv.totalCents, inv.currency)}{" "}
                          {inv.currency}
                        </td>
                        <td className="text-right">
                          <Badge variant={badgeVariant}>
                            {t.invoices.status[display]}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <aside className="flex min-w-0 flex-[0.8] flex-col gap-4">
          <div className="card flex flex-col gap-3.5 p-[18px]">
            <span className="tf-section-heading">{t.clientDetail.contact}</span>
            <div className="h-px bg-[var(--line)]" />
            <DetailRow label={t.clients.email} value={client.email ?? "—"} />
            <DetailRow
              label={t.clients.address}
              value={client.address ?? "—"}
            />
          </div>

          <div className="card flex flex-col gap-3.5 p-[18px]">
            <span className="tf-section-heading">
              {t.clientDetail.billingData}
            </span>
            {client.address ? (
              <p className="text-[13px] leading-relaxed text-[var(--ink-2)]">
                <b className="text-[var(--ink)]">{client.name}</b>
                <br />
                {client.address}
              </p>
            ) : (
              <p className="text-[13px] text-[var(--ink-3)]">—</p>
            )}
            <div className="h-px bg-[var(--line)]" />
            {avgRateCents != null ? (
              <DetailRow
                label={t.clientDetail.usualRate}
                value={formatRatePerHour(avgRateCents, client.currency)}
              />
            ) : null}
            <DetailRow
              label={t.clientDetail.terms}
              value={`30 ${t.clientDetail.days}`}
            />
          </div>
        </aside>
      </div>

      <TfModal
        open={editOpen}
        title={t.clients.edit}
        onClose={() => setEditOpen(false)}
        footer={
          <>
            <div className="grow" />
            <button
              type="button"
              className="btn btn-light hover"
              onClick={() => setEditOpen(false)}
            >
              {t.common.cancel}
            </button>
            <button
              type="button"
              className="btn btn-dark hover lift"
              disabled={update.isPending}
              onClick={() => void handleSave()}
            >
              {t.common.save}
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="field">
            <label>{t.clients.name}</label>
            <input
              className="input"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
          </div>
          <div className="field">
            <label>{t.clients.email}</label>
            <input
              className="input"
              type="email"
              value={form.email}
              onChange={(e) =>
                setForm((f) => ({ ...f, email: e.target.value }))
              }
            />
          </div>
          <div className="field">
            <label>{t.clients.address}</label>
            <textarea
              className="input"
              rows={3}
              value={form.address}
              onChange={(e) =>
                setForm((f) => ({ ...f, address: e.target.value }))
              }
            />
          </div>
          <div className="field">
            <label>{t.clients.currency}</label>
            <select
              className="input"
              value={form.currency}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  currency: e.target.value as typeof form.currency,
                }))
              }
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>
      </TfModal>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 text-[13px]">
      <span className="shrink-0 text-[var(--ink-2)]">{label}</span>
      <span className="fig text-right font-semibold">{value}</span>
    </div>
  );
}
