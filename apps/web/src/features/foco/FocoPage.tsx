import { useMemo, useState } from "react";
import {
  addDays,
  format,
  startOfDay,
  startOfWeek,
  endOfDay,
  subDays,
} from "date-fns";
import { parseLocalDateKey } from "../../lib/civil-date";
import { displayLocale } from "../../lib/locale";
import { Plus } from "lucide-react";
import { isTimerPaused, type TimeEntry } from "@timeflow/shared";
import { GlassTimer } from "../../components/tf/GlassTimer";
import { ConfirmDialog } from "../../components/tf/ConfirmDialog";
import { TaskStartList } from "../../components/tf/TaskStartList";
import { TfTopbar, TfSearchPill } from "../../components/tf/TfTopbar";
import { FocoBentoColumn } from "./components/FocoBentoColumn";
import { FocoDailyStats } from "./components/FocoDailyStats";
import { NuevaTareaModal } from "./components/NuevaTareaModal";
import { TimeEntrySheet } from "../timer/components/TimeEntrySheet";
import {
  useRunningEntry,
  useStartTimer,
  useStopTimer,
  usePauseTimer,
  useResumeTimer,
  useTimeEntries,
  useCreateTimeEntry,
  useDeleteTimeEntry,
  useUpdateTimeEntry,
} from "../timer/hooks/useTimer";
import { entryEditPolicy } from "../timer/lib/entry-edit-policy";
import { useElapsedSeconds } from "../timer/hooks/useElapsed";
import { useProjects } from "../projects/hooks/useProjects";
import { useDashboardSummary } from "../dashboard/hooks/useDashboard";
import { useInvoices } from "../invoices/hooks/useInvoices";
import {
  earnedCentsByProject,
  hoursByProject,
  projectAmountsByCurrency,
  unbilledCentsByProject,
} from "../../lib/project-stats";
import { currentWorkMonth, entriesInWorkPeriod } from "../../lib/work-period";
import { pctChangeLabel } from "../../lib/format-display";
import {
  DEFAULT_DAILY_GOAL_SECONDS,
  sumEntrySeconds,
  todayRange,
  weekRange,
  receivableInvoices,
} from "../../lib/foco-stats";
import { t } from "../../lib/i18n";

export function FocoPage() {
  const today = todayRange();
  const week = weekRange();

  const { data: running } = useRunningEntry();
  const { data: projects = [] } = useProjects();
  const { data: entries = [] } = useTimeEntries();
  const { data: dashboard } = useDashboardSummary();
  const { data: invoices = [] } = useInvoices();

  const start = useStartTimer();
  const stop = useStopTimer();
  const pause = usePauseTimer();
  const resume = useResumeTimer();
  const createEntry = useCreateTimeEntry();
  const updateEntry = useUpdateTimeEntry();
  const deleteEntry = useDeleteTimeEntry();

  const isRunning = running != null && running.endedAt === null;
  const isPaused = running != null && isTimerPaused(running);
  const elapsed = useElapsedSeconds(
    running?.startedAt,
    isRunning,
    running?.pausedAt,
  );

  const [taskDay, setTaskDay] = useState<"today" | "yesterday">("today");
  const [newTaskOpen, setNewTaskOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<TimeEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TimeEntry | null>(null);

  const projectById = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects],
  );

  const todaySeconds = sumEntrySeconds(entries, today.from, today.to);
  const weekSeconds = sumEntrySeconds(entries, week.from, week.to);
  const todayAmounts = projectAmountsByCurrency(
    projects,
    earnedCentsByProject(
      entries.filter(
        (entry) => entry.startedAt >= today.from && entry.startedAt <= today.to,
      ),
    ),
  );
  const yesterday = subDays(new Date(), 1);
  const yesterdayAmounts = projectAmountsByCurrency(
    projects,
    earnedCentsByProject(
      entries.filter(
        (entry) =>
          entry.startedAt >= startOfDay(yesterday).getTime() &&
          entry.startedAt <= endOfDay(yesterday).getTime(),
      ),
    ),
  );
  const todayMoney = todayAmounts.map((amount) => ({
    ...amount,
    delta: pctChangeLabel(
      amount.cents,
      yesterdayAmounts.find((prior) => prior.currency === amount.currency)
        ?.cents ?? 0,
    ),
  }));
  const monthMoney = (dashboard?.kpis.moneyByCurrency ?? []).map((amount) => ({
    currency: amount.currency,
    cents: amount.earningsCents,
    delta: pctChangeLabel(amount.earningsCents, amount.earningsPrevCents),
  }));
  const receivable = receivableInvoices(invoices);
  const receivableCount = receivable.length;
  const receivableMoney = [
    ...new Set(receivable.map((invoice) => invoice.currency)),
  ]
    .sort()
    .map((currency) => ({
      currency,
      cents: receivable
        .filter((invoice) => invoice.currency === currency)
        .reduce((sum, invoice) => sum + invoice.totalCents, 0),
    }));
  const monthLabel = format(new Date(), "MMM", { locale: displayLocale });

  const goalPct = todaySeconds / DEFAULT_DAILY_GOAL_SECONDS;
  const goalRemaining = Math.max(0, DEFAULT_DAILY_GOAL_SECONDS - todaySeconds);

  const taskDate = taskDay === "today" ? new Date() : yesterday;
  const taskFrom = startOfDay(taskDate).getTime();
  const taskTo = endOfDay(taskDate).getTime();
  const taskEntries = useMemo(
    () =>
      entries
        .filter(
          (entry) =>
            entry.endedAt != null &&
            entry.startedAt >= taskFrom &&
            entry.startedAt <= taskTo,
        )
        .sort((a, b) => b.startedAt - a.startedAt),
    [entries, taskFrom, taskTo],
  );
  const month = currentWorkMonth();
  const monthEntries = useMemo(
    () => entriesInWorkPeriod(entries, month),
    [entries, month],
  );
  const projectHours = useMemo(
    () => hoursByProject(monthEntries),
    [monthEntries],
  );
  const unbilledByProject = useMemo(
    () => unbilledCentsByProject(monthEntries),
    [monthEntries],
  );

  const weekDays = useMemo(() => {
    const chart = dashboard?.charts.hoursByDay;
    if (chart?.length === 7) {
      return chart.map((day) => ({
        label: format(parseLocalDateKey(day.date), "EEEEE", {
          locale: displayLocale,
        }),
        seconds: day.seconds,
      }));
    }
    const monday = startOfWeek(new Date(), { weekStartsOn: 1 });
    return Array.from({ length: 7 }, (_, index) => {
      const date = addDays(monday, index);
      return {
        label: format(date, "EEEEE", { locale: displayLocale }),
        seconds: sumEntrySeconds(
          entries,
          startOfDay(date).getTime(),
          endOfDay(date).getTime(),
        ),
      };
    });
  }, [dashboard?.charts.hoursByDay, entries]);

  const activeProjects = projects.filter((p) => p.archivedAt == null);
  const runningProject = running?.projectId
    ? projectById.get(running.projectId)
    : undefined;
  const sessionRate = running?.billable ? running.hourlyRateCents : null;

  const anyModal = newTaskOpen || sheetOpen;

  async function handleStopAndSave() {
    if (running) await stop.mutateAsync(running.id);
  }

  async function handlePlayTask(entry: TimeEntry) {
    await start.mutateAsync({
      description: entry.description || undefined,
      projectId: entry.projectId ?? undefined,
    });
  }

  async function handleNewTask(values: {
    description: string;
    projectId: string | null;
    startNow: boolean;
  }) {
    if (values.startNow) {
      if (isRunning && running) await stop.mutateAsync(running.id);
      await start.mutateAsync({
        description: values.description || undefined,
        projectId: values.projectId ?? undefined,
      });
    }
    setNewTaskOpen(false);
  }

  function openEditEntry(entry: TimeEntry) {
    setEditingEntry(entry);
    setSheetOpen(true);
  }

  async function handleSaveEntry(
    values: {
      description: string;
      projectId: string | null;
      startedAt: number;
      endedAt: number;
      billable: boolean;
    },
    options?: { confirmSentInvoiceEdit?: boolean },
  ) {
    if (editingEntry) {
      await updateEntry.mutateAsync({
        id: editingEntry.id,
        body: {
          ...values,
          ...(options?.confirmSentInvoiceEdit
            ? { confirmSentInvoiceEdit: true }
            : {}),
        },
      });
    } else {
      await createEntry.mutateAsync({
        description: values.description,
        startedAt: values.startedAt,
        endedAt: values.endedAt,
        billable: values.billable,
        ...(values.projectId ? { projectId: values.projectId } : {}),
      });
    }
    setSheetOpen(false);
  }

  async function confirmDeleteEntry() {
    if (!deleteTarget) return;
    await deleteEntry.mutateAsync(deleteTarget.id);
    setSheetOpen(false);
    setEditingEntry(null);
    setDeleteTarget(null);
  }

  const deleteTargetPolicy = deleteTarget
    ? entryEditPolicy(deleteTarget)
    : null;

  return (
    <>
      <div
        className={
          anyModal
            ? "tf-page-hero tf-dimmed flex min-h-0 flex-1 flex-col"
            : "tf-page-hero flex min-h-0 flex-1 flex-col"
        }
      >
        <TfTopbar
          title={t.foco.today}
          subtitle={format(new Date(), "EEEE, MMMM d", {
            locale: displayLocale,
          })}
          actions={
            <>
              <TfSearchPill />
              <button
                type="button"
                className="btn btn-dark hover lift"
                onClick={() => setNewTaskOpen(true)}
              >
                <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden />
                {t.foco.newTask}
              </button>
            </>
          }
        />

        <div className="tf-body tf-foco-body tf-focus-body flex w-full min-w-0 flex-col gap-4 lg:min-h-0 lg:flex-1 lg:flex-row">
          <div className="flex w-full min-w-0 flex-col gap-4 overflow-visible lg:min-h-0 lg:min-w-0 lg:flex-[1.15]">
            {isRunning && running ? (
              <GlassTimer
                mode="active-work"
                description={running.description}
                project={runningProject}
                elapsed={elapsed}
                rateCents={sessionRate}
                currency={runningProject?.clientCurrency ?? "USD"}
                paused={isPaused}
                onPause={() => void pause.mutateAsync(running.id)}
                onResume={() => void resume.mutateAsync(running.id)}
                onStop={() => void handleStopAndSave()}
                pausePending={pause.isPending || resume.isPending}
                stopPending={stop.isPending}
              />
            ) : (
              <GlassTimer
                mode="standby"
                onStartRecording={() => setNewTaskOpen(true)}
              />
            )}

            <TaskStartList
              entries={taskEntries}
              day={taskDay}
              onDayChange={setTaskDay}
              projectById={projectById}
              onPlay={(e) => void handlePlayTask(e)}
              onEdit={openEditEntry}
              disabled={start.isPending || stop.isPending}
            />
            <FocoDailyStats
              className="lg:hidden"
              todayMoney={todayMoney}
              todaySeconds={todaySeconds}
              goalPct={goalPct}
              goalRemaining={goalRemaining}
            />
          </div>

          <FocoBentoColumn
            todayMoney={todayMoney}
            todaySeconds={todaySeconds}
            goalPct={goalPct}
            goalRemaining={goalRemaining}
            weekSeconds={weekSeconds}
            weekDays={weekDays}
            receivableMoney={receivableMoney}
            receivableCount={receivableCount}
            monthMoney={monthMoney}
            monthLabel={monthLabel}
            projects={activeProjects}
            projectHours={projectHours}
            unbilledByProject={unbilledByProject}
          />
        </div>
      </div>

      <NuevaTareaModal
        open={newTaskOpen}
        projects={projects}
        onClose={() => setNewTaskOpen(false)}
        onSubmit={handleNewTask}
        loading={start.isPending}
      />

      <TimeEntrySheet
        open={sheetOpen}
        entry={editingEntry}
        projects={projects}
        onClose={() => setSheetOpen(false)}
        onSave={handleSaveEntry}
        onDelete={
          editingEntry ? async () => setDeleteTarget(editingEntry) : undefined
        }
        loading={createEntry.isPending || updateEntry.isPending}
        deleteLoading={deleteEntry.isPending}
      />

      <ConfirmDialog
        open={deleteTarget != null}
        title={t.timer.deleteEntry}
        message={
          deleteTargetPolicy?.draftInvoiced
            ? t.timer.deleteConfirmDraft
            : t.timer.deleteConfirm
        }
        onConfirm={() => void confirmDeleteEntry()}
        onClose={() => setDeleteTarget(null)}
        loading={deleteEntry.isPending}
        destructive
      />
    </>
  );
}
