import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { CURRENCIES, type Client, type ClientCreate } from "@timeflow/shared";
import { TfTopbar, TfSearchPill } from "../../components/tf/TfTopbar";
import { TfModal } from "../../components/tf/TfModal";
import { Glyph } from "../../components/tf/Glyph";
import { Badge } from "../../components/tf/Badge";
import {
  formatMoneyExact,
  formatDurationHuman,
} from "../../lib/format-display";
import {
  WorkPeriodControl,
  useWorkPeriod,
  workPeriodLabel,
} from "../../components/tf/WorkPeriodControl";
import { entriesInWorkPeriod } from "../../lib/work-period";
import { workByProject } from "../../lib/project-stats";
import { exactAmountsLabel, invoiceAmounts } from "../../lib/invoice-totals";
import { useTimeEntries } from "../timer/hooks/useTimer";
import { t } from "../../lib/i18n";
import { useProjects } from "../projects/hooks/useProjects";
import { useInvoices } from "../invoices/hooks/useInvoices";
import { useCreateClient, useUpdateClient } from "./hooks/useClients";
import { useClients } from "./hooks/useClients";

const CLIENT_COLORS = ["#C96442", "#B07F2A", "#3D9A70", "#8B6DD0"];

function clientColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return CLIENT_COLORS[Math.abs(h) % CLIENT_COLORS.length]!;
}

type FormState = {
  name: string;
  email: string;
  address: string;
  currency: (typeof CURRENCIES)[number];
};

const emptyForm = (): FormState => ({
  name: "",
  email: "",
  address: "",
  currency: "USD",
});

function clientBadge(
  clientId: string,
  invoices: {
    clientId: string;
    status: string;
    dueDate: number | null;
    totalCents: number;
  }[],
  now: number,
): { variant: "rec" | "amber" | "stop" | "mute"; label: string } {
  const invs = invoices.filter((i) => i.clientId === clientId);
  const overdue = invs.some(
    (i) => i.status === "sent" && i.dueDate != null && i.dueDate < now,
  );
  if (overdue) return { variant: "stop", label: t.invoices.status.overdue };
  const receivable = invs
    .filter((i) => i.status === "sent")
    .reduce((s, i) => s + i.totalCents, 0);
  if (receivable > 0) return { variant: "amber", label: t.foco.receivable };
  return { variant: "rec", label: t.foco.active };
}

export function ClientsPage() {
  const [period, setPeriod] = useWorkPeriod();
  const clientQuery = useClients();
  const projectQuery = useProjects();
  const invoiceQuery = useInvoices();
  const entryQuery = useTimeEntries();
  const { data: clients = [] } = clientQuery;
  const { data: projects = [] } = projectQuery;
  const { data: invoices = [] } = invoiceQuery;
  const { data: entries = [] } = entryQuery;
  const queries = [clientQuery, projectQuery, invoiceQuery, entryQuery];
  const isLoading = queries.some((query) => query.isLoading);
  const isError = queries.some((query) => query.isError);
  const create = useCreateClient();
  const update = useUpdateClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [nameError, setNameError] = useState<string | undefined>();

  const now = Date.now();

  const work = useMemo(
    () => workByProject(entriesInWorkPeriod(entries, period)),
    [entries, period],
  );

  function openCreate() {
    setEditing(null);
    setForm(emptyForm());
    setNameError(undefined);
    setModalOpen(true);
  }

  async function handleSubmit() {
    if (!form.name.trim()) {
      setNameError(t.common.nameRequired);
      return;
    }
    const body: ClientCreate = {
      name: form.name.trim(),
      currency: form.currency,
      ...(form.email.trim() ? { email: form.email.trim() } : {}),
      ...(form.address.trim() ? { address: form.address.trim() } : {}),
    };
    if (editing) await update.mutateAsync({ id: editing.id, body });
    else await create.mutateAsync(body);
    setModalOpen(false);
  }

  const active = clients.filter((c) => c.archivedAt == null);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <TfTopbar
        title={t.nav.clients}
        subtitle={`${active.length} ${t.nav.clients.toLowerCase()} · ${projects.length} ${t.nav.projects.toLowerCase()}`}
        actions={
          <>
            <TfSearchPill />
            <button
              type="button"
              className="btn btn-dark hover lift"
              onClick={openCreate}
            >
              <Plus className="h-4 w-4" aria-hidden />
              {t.clients.create}
            </button>
          </>
        }
      />

      <div className="tf-body scroll flex-1">
        <WorkPeriodControl period={period} onChange={setPeriod} />
        <p className="tf-metric-note">{t.billing.unbilledHelp}</p>
        {isError ? (
          <p role="alert">
            {t.billing.loadError}{" "}
            <button
              className="btn btn-light"
              onClick={() => queries.forEach((query) => void query.refetch())}
            >
              {t.billing.retry}
            </button>
          </p>
        ) : isLoading ? (
          <p className="text-sm text-[var(--ink-3)]">{t.common.loading}</p>
        ) : active.length === 0 ? (
          <p className="text-sm text-[var(--ink-3)]">{t.clients.empty}</p>
        ) : (
          <div className="tf-entity-grid">
            {active.map((client) => {
              const color = clientColor(client.name);
              const clientProjects = projects.filter(
                (project) => project.clientId === client.id,
              );
              const unbilled = clientProjects.reduce(
                (sum, project) =>
                  sum + (work.get(project.id)?.unbilledCents ?? 0),
                0,
              );
              const seconds = clientProjects.reduce(
                (sum, project) => sum + (work.get(project.id)?.seconds ?? 0),
                0,
              );
              const clientInvoices = invoices.filter(
                (invoice) => invoice.clientId === client.id,
              );
              const paid = clientInvoices.filter(
                (invoice) => invoice.status === "paid",
              );
              const sent = clientInvoices.filter(
                (invoice) => invoice.status === "sent",
              );
              const moneyLabel = (rows: typeof invoices) =>
                exactAmountsLabel(invoiceAmounts(rows), [client.currency]);

              const badge = clientBadge(client.id, invoices, now);
              const receivableAccent =
                badge.variant === "stop"
                  ? "stop"
                  : badge.variant === "amber"
                    ? "amber"
                    : "mute";

              return (
                <Link
                  key={client.id}
                  to={`/clients/${client.id}?period=${period}`}
                  className="card lift flex flex-col gap-4 p-5"
                >
                  <div className="tf-entity-card-heading flex items-center gap-3">
                    <Glyph
                      label={client.name}
                      color={color}
                      size={46}
                      radius={14}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-bold">
                        {client.name}
                      </p>
                      {client.email ? (
                        <p className="truncate text-[12.5px] text-[var(--ink-2)]">
                          {client.email}
                        </p>
                      ) : null}
                    </div>
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                  </div>
                  <div className="tf-work-primary">
                    <span className="text-xs text-[var(--ink-2)]">
                      {t.billing.periodUnbilled.replace(
                        "{period}",
                        workPeriodLabel(period),
                      )}
                    </span>
                    <p
                      className="fig text-[28px] font-extrabold"
                      style={{
                        color: unbilled > 0 ? "var(--amber)" : "var(--ink)",
                      }}
                    >
                      {formatMoneyExact(unbilled, client.currency)}{" "}
                      <small className="text-xs">{client.currency}</small>
                    </p>
                    <p className="fig text-xs text-[var(--ink-2)]">
                      {formatDurationHuman(seconds)} ·{" "}
                      {t.billing.tracked.toLowerCase()} ·{" "}
                      {clientProjects.length}{" "}
                      {clientProjects.length === 1
                        ? t.billing.projectSingular
                        : t.billing.projectCount}
                    </p>
                  </div>
                  <div className="border-t border-[var(--line)] pt-3">
                    <p className="mb-2 text-xs text-[var(--ink-2)]">
                      {t.billing.collectionTitle}
                    </p>
                    <div className="tf-client-stats grid min-w-0 grid-cols-2 gap-2">
                      <ClientInset
                        label={t.billing.outstanding}
                        value={moneyLabel(sent)}
                        accent={sent.length ? receivableAccent : undefined}
                      />
                      <ClientInset
                        label={t.billing.collected}
                        value={moneyLabel(paid)}
                      />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <TfModal
        open={modalOpen}
        title={editing ? t.clients.edit : t.clients.create}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <div className="grow" />
            <button
              type="button"
              className="btn btn-light hover"
              onClick={() => setModalOpen(false)}
            >
              {t.common.cancel}
            </button>
            <button
              type="button"
              className="btn btn-dark hover lift"
              disabled={create.isPending || update.isPending}
              onClick={() => void handleSubmit()}
            >
              {editing ? t.common.save : t.common.create}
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
            {nameError ? (
              <span className="text-xs text-[var(--stop)]">{nameError}</span>
            ) : null}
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
                  currency: e.target.value as FormState["currency"],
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

function ClientInset({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: "amber" | "stop" | "mute";
}) {
  const color =
    accent === "amber"
      ? "var(--amber)"
      : accent === "stop"
        ? "var(--stop)"
        : accent === "mute"
          ? "var(--ink-3)"
          : "var(--ink)";

  return (
    <div className="inset flex min-w-0 flex-col px-2.5 py-2.5 max-lg:px-2 max-lg:py-2 lg:flex-1 lg:px-3.5 lg:py-3">
      <span className="eyebrow truncate text-[9.5px] max-lg:text-[8.5px]">
        {label}
      </span>
      <p
        className="fig mt-1 truncate text-lg font-extrabold max-lg:text-sm"
        style={{ color }}
      >
        {value}
      </p>
    </div>
  );
}
