import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ChevronLeft, FileText, Pencil } from "lucide-react";
import { endOfDay, format, startOfWeek, subWeeks } from "date-fns";
import { displayLocale } from "../../lib/locale";
import type { ProjectCreate } from "@timeflow/shared";
import { TfTopbar } from "../../components/tf/TfTopbar";
import { StatCard } from "../../components/tf/StatCard";
import { Glyph } from "../../components/tf/Glyph";
import {
  formatDurationClock,
  formatHoursDecimal,
  formatMoneyExact,
  formatRatePerHour,
} from "../../lib/format-display";
import {
  WorkPeriodControl,
  useWorkPeriod,
  workPeriodLabel,
} from "../../components/tf/WorkPeriodControl";
import { entriesInWorkPeriod } from "../../lib/work-period";
import { workByProject } from "../../lib/project-stats";
import { ProjectSessions } from "./components/ProjectSessions";
import { t } from "../../lib/i18n";
import { useClients } from "../clients/hooks/useClients";
import { useProjects, useUpdateProject } from "./hooks/useProjects";
import { useTimeEntries } from "../timer/hooks/useTimer";
import { ProjectFormModal } from "./components/ProjectFormModal";

const DEFAULT_COLOR = "#C96442";

export function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [period, setPeriod] = useWorkPeriod();

  const projectQuery = useProjects();
  const { data: projects = [] } = projectQuery;
  const clientQuery = useClients();
  const { data: clients = [] } = clientQuery;
  const entryQuery = useTimeEntries();
  const { data: entries = [] } = entryQuery;
  const update = useUpdateProject();

  const [editOpen, setEditOpen] = useState(false);

  const project = projects.find((p) => p.id === id);

  const projectEntries = useMemo(
    () => entries.filter((e) => e.projectId === id && e.endedAt != null),
    [entries, id],
  );

  const seconds = useMemo(
    () =>
      projectEntries.reduce(
        (s, e) => s + Math.floor((e.endedAt! - e.startedAt) / 1000),
        0,
      ),
    [projectEntries],
  );

  const periodEntries = useMemo(
    () =>
      [...entriesInWorkPeriod(projectEntries, period)].sort(
        (a, b) => b.startedAt - a.startedAt,
      ),
    [projectEntries, period],
  );

  const periodWork = workByProject(periodEntries).get(id ?? "") ?? {
    seconds: 0,
    billableCents: 0,
    unbilledCents: 0,
    unbilledSeconds: 0,
  };

  const weeklyBars = useMemo(() => {
    const weeks: { label: string; seconds: number }[] = [];
    for (let i = 7; i >= 0; i--) {
      const weekStart = startOfWeek(subWeeks(new Date(), i), {
        weekStartsOn: 1,
      });
      const weekEnd = endOfDay(new Date(weekStart.getTime() + 6 * 86400_000));
      const fromMs = weekStart.getTime();
      const toMs = weekEnd.getTime();
      const sec = projectEntries
        .filter((e) => e.startedAt >= fromMs && e.startedAt <= toMs)
        .reduce((s, e) => s + Math.floor((e.endedAt! - e.startedAt) / 1000), 0);
      weeks.push({
        label: format(weekStart, "w", { locale: displayLocale }),
        seconds: sec,
      });
    }
    return weeks;
  }, [projectEntries]);

  useEffect(() => {
    const state = location.state as { edit?: boolean } | null;
    if (state?.edit && project) {
      setEditOpen(true);
      window.history.replaceState({}, "");
    }
  }, [location.state, project?.id]);

  const queries = [projectQuery, clientQuery, entryQuery];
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

  if (!project) {
    return (
      <div className="tf-body">
        <p className="text-sm text-[var(--ink-3)]">{t.common.loading}</p>
        <Link to="/projects" className="text-sm text-[var(--ink)] underline">
          {t.nav.projects}
        </Link>
      </div>
    );
  }

  const hours = seconds / 3600;
  const budgetHours = project.budgetHours ?? null;
  const hasBudget = budgetHours != null && budgetHours > 0;
  const pctBudget = hasBudget ? Math.min(100, (hours / budgetHours) * 100) : 0;
  const currency =
    project.clientCurrency ??
    clients.find((c) => c.id === project.clientId)?.currency ??
    "USD";
  const budgetCents = hasBudget
    ? Math.round(project.hourlyRateCents * budgetHours)
    : 0;

  async function handleSave(body: ProjectCreate, projectId?: string) {
    if (!projectId) return;
    await update.mutateAsync({ id: projectId, body });
    setEditOpen(false);
  }

  const statusLabel =
    project.archivedAt != null ? t.projects.completed : t.foco.active;
  const statusVariant = project.archivedAt != null ? "mute" : "rec";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <TfTopbar
        detailTitle
        title={project.name}
        subtitle={project.clientName}
        titleGlyph={{ label: project.name, color: project.color }}
        titleStatus={{ variant: statusVariant, label: statusLabel }}
        leading={
          <button
            type="button"
            className="tf-x hover shrink-0"
            style={{ width: 38, height: 38, borderRadius: 11 }}
            onClick={() => navigate(`/projects?period=${period}`)}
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
              onClick={() => setEditOpen(true)}
            >
              <Pencil className="h-4 w-4" aria-hidden />
              {t.common.edit}
            </button>
            <button
              type="button"
              className="btn btn-dark hover lift"
              onClick={() =>
                navigate("/invoices", { state: { clientId: project.clientId } })
              }
            >
              <FileText className="h-4 w-4" aria-hidden />
              {t.projectDetail.invoice}
            </button>
          </>
        }
      />

      <div className="tf-body tf-detail-body scroll min-h-0 flex-1">
        <div className="flex min-w-0 flex-[1.5] flex-col gap-4">
          <WorkPeriodControl period={period} onChange={setPeriod} />
          <div className="tf-summary-strip tf-detail-summary tf-project-summary">
            <div className="card flex flex-col justify-center">
              <span className="eyebrow">{t.billing.unbilled}</span>
              <p className="tf-project-unbilled-value">
                <strong className="fig">
                  {formatMoneyExact(periodWork.unbilledCents, currency)}
                </strong>
                <span>{currency}</span>
              </p>
              <p className="mt-1 text-[11.5px] text-[var(--ink-2)]">
                {formatDurationClock(periodWork.unbilledSeconds)} · h:mm:ss
              </p>
            </div>
            <StatCard
              label={t.log.exactDuration}
              value={formatDurationClock(periodWork.seconds)}
              sub={workPeriodLabel(period)}
            />
            <StatCard
              label={t.billing.workValue}
              value={`${formatMoneyExact(periodWork.billableCents, currency)} ${currency}`}
            />
            <StatCard
              label={t.billing.includedInInvoices}
              value={`${formatMoneyExact(periodWork.billableCents - periodWork.unbilledCents, currency)} ${currency}`}
            />
          </div>
          <details className="tf-project-calculation">
            <summary>{t.projectDetail.calculationDetails}</summary>
            <p>
              {t.billing.periodHelp} {t.billing.workValueHelp}{" "}
              {t.billing.invoicedWorkHelp} {t.projectDetail.sessionsHelp}
            </p>
          </details>

          <ProjectSessions
            entries={periodEntries}
            period={period}
            projectId={project.id}
            clientId={project.clientId}
            currency={currency}
            seconds={periodWork.seconds}
            cents={periodWork.billableCents}
          />

          {hasBudget ? (
            <div className="card p-[18px]">
              <div className="mb-3.5 flex items-baseline justify-between">
                <span className="tf-section-heading">
                  {t.billing.budgetLifetime}
                </span>
                <span className="text-[12.5px] text-[var(--ink-2)]">
                  <b className="fig text-[var(--ink)]">
                    {formatHoursDecimal(seconds)}
                  </b>{" "}
                  / {budgetHours} h
                </span>
              </div>
              <div className="bar-track h-2.5">
                <div
                  className="bar-fill"
                  style={{ width: `${pctBudget}%`, background: project.color }}
                />
              </div>
            </div>
          ) : null}

          <div className="card p-[18px]">
            <div className="mb-4 flex items-baseline justify-between">
              <span className="tf-section-heading">
                {t.projectDetail.hoursPerWeek}
              </span>
              <span className="fig text-[13px] font-bold text-[var(--ink-2)]">
                {t.projectDetail.last8Weeks}
              </span>
            </div>
            <ProjectWeeklyBars weeks={weeklyBars} color={project.color} />
          </div>
        </div>

        <aside className="flex min-w-0 flex-[0.8] flex-col gap-4">
          <div className="card flex flex-col gap-4 p-[18px]">
            <span className="tf-section-heading">
              {t.projectDetail.details}
            </span>
            <div className="flex items-center gap-3">
              <Glyph
                label={project.clientName}
                color={project.color}
                size={34}
                radius={10}
              />
              <div>
                <div className="text-[11px] font-semibold text-[var(--ink-3)]">
                  {t.invoices.client}
                </div>
                <div className="text-sm font-semibold">
                  {project.clientName}
                </div>
              </div>
            </div>
            <div className="h-px bg-[var(--line)]" />
            <DetailRow
              label={t.billing.currentRate}
              value={`${formatRatePerHour(project.hourlyRateCents, currency)} ${currency}`}
            />
            <DetailRow
              label={t.billing.budgetLifetime}
              value={
                hasBudget
                  ? `${budgetHours} h · ${formatMoneyExact(budgetCents, currency)}`
                  : t.projects.noBudget
              }
            />
          </div>
        </aside>
      </div>

      <ProjectFormModal
        open={editOpen}
        project={project}
        clients={clients}
        defaultColor={DEFAULT_COLOR}
        onClose={() => setEditOpen(false)}
        onSave={handleSave}
        loading={update.isPending}
      />
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-[13.5px]">
      <span className="text-[var(--ink-2)]">{label}</span>
      <span className="fig font-semibold">{value}</span>
    </div>
  );
}

function ProjectWeeklyBars({
  weeks,
  color,
}: {
  weeks: { label: string; seconds: number }[];
  color: string;
}) {
  const max = Math.max(...weeks.map((w) => w.seconds), 1);
  const lastIdx = weeks.length - 1;

  return (
    <div className="flex h-[120px] items-end gap-3">
      {weeks.map((w, i) => {
        const h = w.seconds / max;
        const highlight = i >= lastIdx - 1;
        return (
          <div
            key={`${w.label}-${i}`}
            className="flex h-full flex-1 flex-col items-center justify-end gap-2"
          >
            <div
              className="w-full max-w-[30px] rounded-[7px]"
              style={{
                height: `${Math.max(h * 100, 4)}%`,
                background: highlight ? color : "#E2DAD6",
              }}
            />
            <span
              className={`text-[10.5px] ${highlight ? "font-semibold text-[var(--ink)]" : "text-[var(--ink-3)]"}`}
            >
              {w.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
