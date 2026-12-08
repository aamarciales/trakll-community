import { useEffect, useMemo, useState } from "react";
import { Play, Square, Pencil } from "lucide-react";
import { startOfDay, endOfDay, format, subDays } from "date-fns";
import { displayLocale } from "../../lib/locale";
import type { RecentProject, TimeEntry } from "@timeflow/shared";
import { Button } from "../../components/ui/button";
import { ProjectDot } from "../../components/ProjectDot";
import { amountCents, formatDuration, formatMoney } from "../../lib/money";
import { cn } from "../../lib/cn";
import { t } from "../../lib/i18n";
import { useProjects } from "../projects/hooks/useProjects";
import { ProjectPicker } from "./components/ProjectPicker";
import { TimeEntrySheet } from "./components/TimeEntrySheet";
import {
  useRecentProjects,
  useRunningEntry,
  useStartTimer,
  useStopTimer,
  useTimeEntries,
  useCreateTimeEntry,
  useUpdateTimeEntry,
} from "./hooks/useTimer";
import { useElapsedSeconds } from "./hooks/useElapsed";

function listRange(): { from: number; to: number } {
  const now = new Date();
  return {
    from: startOfDay(subDays(now, 30)).getTime(),
    to: endOfDay(now).getTime(),
  };
}

export function TimerPage() {
  const { from, to } = listRange();
  const { data: running } = useRunningEntry();
  const { data: recent } = useRecentProjects();
  const { data: projects = [] } = useProjects();
  const { data: entries = [] } = useTimeEntries(from, to);
  const start = useStartTimer();
  const stop = useStopTimer();
  const createEntry = useCreateTimeEntry();
  const updateEntry = useUpdateTimeEntry();

  const isRunning = running != null && running.endedAt === null;
  const elapsed = useElapsedSeconds(
    running?.startedAt,
    isRunning,
    running?.pausedAt,
  );

  const [description, setDescription] = useState("");
  const [projectId, setProjectId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<TimeEntry | null>(null);

  useEffect(() => {
    if (isRunning && running) {
      setDescription(running.description);
      setProjectId(running.projectId);
    }
  }, [isRunning, running?.id]);

  const projectById = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects],
  );

  async function handleToggle() {
    if (isRunning && running) {
      await stop.mutateAsync(running.id);
      return;
    }
    await start.mutateAsync({
      description: description.trim() || undefined,
      projectId: projectId ?? undefined,
    });
  }

  async function handleRecentChip(chip: RecentProject) {
    await start.mutateAsync({ projectId: chip.projectId });
  }

  async function handleResume(entry: TimeEntry) {
    await start.mutateAsync({
      description: entry.description || undefined,
      projectId: entry.projectId ?? undefined,
    });
  }

  function openCreateEntry() {
    setEditingEntry(null);
    setSheetOpen(true);
  }

  function openEditEntry(entry: TimeEntry) {
    setEditingEntry(entry);
    setSheetOpen(true);
  }

  async function handleSaveEntry(values: {
    description: string;
    projectId: string | null;
    startedAt: number;
    endedAt: number;
    billable: boolean;
  }) {
    if (editingEntry) {
      if (editingEntry.invoicedAt != null) return;
      await updateEntry.mutateAsync({
        id: editingEntry.id,
        body: {
          description: values.description,
          projectId: values.projectId,
          startedAt: values.startedAt,
          endedAt: values.endedAt,
          billable: values.billable,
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

  const grouped = useMemo(() => groupEntriesByDay(entries), [entries]);

  return (
    <div className="space-y-6">
      <section
        aria-label="Temporizador"
        className={cn(
          "flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:flex-wrap sm:items-center",
          isRunning
            ? "border-accent bg-accent/5 dark:border-accent/50"
            : "border-zinc-200 dark:border-zinc-800",
        )}
      >
        <div className="flex w-full items-center gap-3 sm:flex-1 sm:min-w-[200px]">
          {isRunning ? (
            <span className="relative flex h-3 w-3 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-75" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-accent" />
            </span>
          ) : null}
          <input
            className="min-w-0 flex-1 bg-transparent outline-none text-sm focus-visible:ring-2 focus-visible:ring-accent rounded-sm px-1"
            placeholder={t.timer.placeholder}
            aria-label={t.timer.placeholder}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={start.isPending || stop.isPending}
          />
        </div>
        <div className="w-full sm:w-auto sm:min-w-[180px]">
          <ProjectPicker
            projects={projects}
            value={projectId}
            onChange={setProjectId}
            disabled={isRunning || start.isPending || stop.isPending}
          />
        </div>
        <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:ml-auto">
          <span className="font-mono tnum text-2xl tabular-nums">
            {formatDuration(elapsed)}
          </span>
          <Button
            type="button"
            variant="primary"
            size="icon"
            className="h-11 w-11 shrink-0"
            aria-label={isRunning ? t.timer.stop : t.timer.start}
            disabled={start.isPending || stop.isPending}
            onClick={() => void handleToggle()}
          >
            {isRunning ? (
              <Square className="h-5 w-5" />
            ) : (
              <Play className="h-5 w-5" />
            )}
          </Button>
        </div>
      </section>

      <section
        aria-label={t.timer.recent}
        className="flex flex-wrap items-center gap-2"
      >
        <span className="text-xs text-zinc-400 w-full sm:w-auto">
          {t.timer.recent}
        </span>
        {recent?.map((chip) => (
          <button
            key={chip.projectId}
            type="button"
            disabled={start.isPending || isRunning}
            onClick={() => void handleRecentChip(chip)}
            className="inline-flex items-center gap-2 rounded-full border border-zinc-200 px-3 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-900 disabled:opacity-50"
          >
            <ProjectDot color={chip.color} />
            <span>
              {chip.projectName} · {chip.clientName}
            </span>
          </button>
        ))}
      </section>

      <section aria-label={t.timer.entries} className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium">{t.timer.entries}</h2>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={openCreateEntry}
          >
            {t.timer.addManual}
          </Button>
        </div>
        {grouped.length === 0 ? (
          <p className="text-sm text-zinc-500">{t.timer.empty}</p>
        ) : (
          grouped.map(({ day, items }) => (
            <div key={day}>
              <div className="flex items-baseline justify-between mb-2">
                <h3 className="text-sm font-medium capitalize">
                  {formatDayLabel(day)}
                </h3>
                <span className="text-xs text-zinc-500 font-mono tnum">
                  {formatDuration(totalSeconds(items))}
                </span>
              </div>
              <ul>
                {items.map((entry) => (
                  <EntryRow
                    key={entry.id}
                    entry={entry}
                    projectById={projectById}
                    onResume={() => void handleResume(entry)}
                    onEdit={() => openEditEntry(entry)}
                    resumeDisabled={isRunning || start.isPending}
                  />
                ))}
              </ul>
            </div>
          ))
        )}
      </section>

      <TimeEntrySheet
        open={sheetOpen}
        entry={editingEntry}
        projects={projects}
        onClose={() => setSheetOpen(false)}
        onSave={handleSaveEntry}
        loading={createEntry.isPending || updateEntry.isPending}
      />
    </div>
  );
}

function formatDayLabel(day: string) {
  const d = new Date(day);
  if (startOfDay(new Date()).getTime() === startOfDay(d).getTime()) {
    return t.timer.today;
  }
  return format(d, "EEEE d MMM", { locale: displayLocale });
}

function groupEntriesByDay(entries: TimeEntry[]) {
  const map = new Map<string, TimeEntry[]>();
  for (const e of entries) {
    const day = startOfDay(new Date(e.startedAt)).toISOString();
    const list = map.get(day) ?? [];
    list.push(e);
    map.set(day, list);
  }
  return [...map.entries()]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([day, items]) => ({ day, items }));
}

function totalSeconds(entries: TimeEntry[]) {
  return entries.reduce((acc, e) => {
    if (!e.endedAt) return acc;
    return acc + Math.floor((e.endedAt - e.startedAt) / 1000);
  }, 0);
}

function EntryRow({
  entry,
  projectById,
  onResume,
  onEdit,
  resumeDisabled,
}: {
  entry: TimeEntry;
  projectById: Map<string, { name: string; color: string; clientName: string }>;
  onResume: () => void;
  onEdit: () => void;
  resumeDisabled: boolean;
}) {
  const project = entry.projectId
    ? projectById.get(entry.projectId)
    : undefined;
  const seconds =
    entry.endedAt != null
      ? Math.floor((entry.endedAt - entry.startedAt) / 1000)
      : 0;
  const money =
    entry.hourlyRateCents != null && entry.billable
      ? amountCents(seconds, entry.hourlyRateCents)
      : null;
  const currency = "USD";
  const isInvoiced = entry.invoicedAt != null;

  return (
    <li className="border-b border-zinc-200 py-3 dark:border-zinc-800">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-sm truncate">{entry.description || "—"}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-zinc-500">
            {project ? (
              <span className="inline-flex min-w-0 max-w-full items-center gap-1 truncate">
                <ProjectDot color={project.color} />
                {project.name}
              </span>
            ) : (
              t.timer.noProject
            )}
            {entry.endedAt ? (
              <span className="font-mono tnum shrink-0">
                {format(new Date(entry.startedAt), "HH:mm")}–
                {format(new Date(entry.endedAt), "HH:mm")}
              </span>
            ) : null}
            {isInvoiced ? (
              <span className="text-amber-600 dark:text-amber-500">
                {t.timer.invoiced}
              </span>
            ) : null}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-0.5">
          <span className="text-sm font-mono tnum">
            {formatDuration(seconds)}
          </span>
          {money != null ? (
            <span className="text-xs font-mono tnum text-zinc-600 dark:text-zinc-400">
              {formatMoney(money, currency)}
            </span>
          ) : null}
        </div>
      </div>
      <div className="mt-2 flex justify-end gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          aria-label={t.timer.resume}
          disabled={resumeDisabled}
          onClick={onResume}
        >
          <Play className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          aria-label={t.common.edit}
          onClick={onEdit}
        >
          <Pencil className="h-4 w-4" />
        </Button>
      </div>
    </li>
  );
}
