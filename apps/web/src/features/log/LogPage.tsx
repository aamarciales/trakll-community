import { useEffect, useMemo, useState } from "react";
import { CheckSquare, Copy, Plus, Pencil, Square } from "lucide-react";
import { toast } from "sonner";
import { useSearchParams } from "react-router-dom";
import { Segmented } from "../../components/tf/Segmented";
import {
  LogBulkEditModal,
  type BulkEditPatch,
} from "./components/LogBulkEditModal";
import { LogRangePicker } from "./components/LogRangePicker";
import { ActivityDayGroup } from "./components/LogActivityRows";
import { DayGroup } from "./components/LogWorkRows";
import {
  logRangeFromParams,
  logRangeToParams,
  logRangeBounds,
  logRangeSubtitle,
  type LogRange,
} from "./lib/log-range";
import type { TimeEntryDraft } from "../timer/lib/time-entry-draft";
import type { ActivityEntryWithActivity, TimeEntry } from "@timeflow/shared";
import { ConfirmDialog } from "../../components/tf/ConfirmDialog";
import { TfTopbar } from "../../components/tf/TfTopbar";
import { formatDurationClock } from "../../lib/format-display";
import { browserTimeZone, zonedDayKey } from "../../lib/zoned-calendar";
import {
  useTimeEntries,
  useCreateTimeEntry,
  useUpdateTimeEntry,
  useDeleteTimeEntry,
} from "../timer/hooks/useTimer";
import { entryEditPolicy } from "../timer/lib/entry-edit-policy";
import {
  useActivityEntries,
  useActivities,
  useCreateActivityEntry,
  useDeleteActivityEntry,
  useUpdateActivityEntry,
} from "../goals/hooks/useGoals";
import { useProjects } from "../projects/hooks/useProjects";
import { TimeEntrySheet } from "../timer/components/TimeEntrySheet";
import { ActivityEntrySheet } from "../goals/components/ActivityEntrySheet";
import { t } from "../../lib/i18n";
import { useClients } from "../clients/hooks/useClients";
import { TfSelect } from "../../components/tf/TfSelect";
import { filterLogEntries, UNASSIGNED_PROJECT } from "./lib/log-filters";

function groupByDay(
  entries: TimeEntry[],
  timeZone: string,
): Map<string, TimeEntry[]> {
  const map = new Map<string, TimeEntry[]>();
  for (const e of entries) {
    if (e.endedAt == null) continue;
    const key = zonedDayKey(e.startedAt, timeZone);
    const list = map.get(key) ?? [];
    list.push(e);
    map.set(key, list);
  }
  return map;
}

export function LogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const logTab = searchParams.get("tab") === "personal" ? "personal" : "work";
  const range = useMemo(() => logRangeFromParams(searchParams), [searchParams]);
  const clientId = searchParams.get("client") ?? "";
  const projectId = searchParams.get("project") ?? "";
  const hasFilters = Boolean(clientId || projectId);
  function setRange(value: LogRange) {
    setSearchParams((previous) => logRangeToParams(value, previous), {
      replace: true,
    });
  }
  const { from, to } = useMemo(() => logRangeBounds(range), [range]);
  const entryQuery = useTimeEntries(from, to);
  const { data: entries = [] } = entryQuery;
  const { data: activityEntries = [] } = useActivityEntries(from, to);
  const { data: activities = [] } = useActivities();
  const projectQuery = useProjects();
  const { data: projects = [] } = projectQuery;
  const clientQuery = useClients();
  const { data: clients = [] } = clientQuery;
  const workQueries = [entryQuery, projectQuery, clientQuery];
  const workLoading = workQueries.some((query) => query.isLoading);
  const workError = workQueries.some((query) => query.isError);
  const availableProjects = projects.filter(
    (project) => !clientId || project.clientId === clientId,
  );
  function setFilter(key: "client" | "project", value: string) {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (value) next.set(key, value);
        else next.delete(key);
        if (
          key === "client" &&
          value &&
          projects.find((project) => project.id === projectId)?.clientId !==
            value
        ) {
          next.delete("project");
        }
        return next;
      },
      { replace: true },
    );
  }
  function clearFilters() {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete("client");
        next.delete("project");
        return next;
      },
      { replace: true },
    );
  }
  const createEntry = useCreateTimeEntry();
  const updateEntry = useUpdateTimeEntry();
  const deleteEntry = useDeleteTimeEntry();
  const createActivityEntry = useCreateActivityEntry();
  const updateActivityEntry = useUpdateActivityEntry();
  const deleteActivityEntry = useDeleteActivityEntry();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [activitySheetOpen, setActivitySheetOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<TimeEntry | null>(null);
  const [editingActivityEntry, setEditingActivityEntry] =
    useState<ActivityEntryWithActivity | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TimeEntry | null>(null);
  const [deleteActivityTarget, setDeleteActivityTarget] =
    useState<ActivityEntryWithActivity | null>(null);
  const [deleteBlockedOpen, setDeleteBlockedOpen] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectedActivityIds, setSelectedActivityIds] = useState<Set<string>>(
    new Set(),
  );
  const [bulkEditOpen, setBulkEditOpen] = useState(false);
  const [entryDraft, setEntryDraft] = useState<TimeEntryDraft | null>(null);

  const projectById = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects],
  );

  const completed = filterLogEntries(entries, projects, {
    clientId,
    projectId,
  });
  const completedActivity = activityEntries.filter((e) => e.endedAt != null);
  const totalSeconds =
    logTab === "personal"
      ? completedActivity.reduce(
          (s, e) => s + Math.floor((e.endedAt! - e.startedAt) / 1000),
          0,
        )
      : completed.reduce(
          (s, e) => s + Math.floor((e.endedAt! - e.startedAt) / 1000),
          0,
        );
  const timeZone = browserTimeZone();
  const byDay = groupByDay(completed, timeZone);
  const days = [...byDay.entries()].sort((a, b) => b[0].localeCompare(a[0]));

  useEffect(() => {
    setSelectMode(false);
    setSelectedIds(new Set());
    setSelectedActivityIds(new Set());
    setBulkEditOpen(false);
  }, [logTab, from, to, clientId, projectId]);

  const activityByDay = useMemo(() => {
    const map = new Map<string, typeof completedActivity>();
    for (const e of completedActivity) {
      const key = zonedDayKey(e.startedAt, timeZone);
      const list = map.get(key) ?? [];
      list.push(e);
      map.set(key, list);
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [completedActivity, timeZone]);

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
    setEntryDraft(null);
  }

  function openCreateEntry() {
    setEditingEntry(null);
    setEntryDraft(null);
    setSheetOpen(true);
  }

  function duplicateEntry(entry: TimeEntry) {
    if (entry.endedAt == null) return;
    setEditingEntry(null);
    setEntryDraft({
      description: entry.description,
      projectId: entry.projectId,
      startedAt: entry.startedAt,
      endedAt: entry.endedAt,
      billable: entry.billable,
    });
    setSheetOpen(true);
  }

  function toggleSelectMode() {
    setSelectMode((on) => {
      if (on) {
        setSelectedIds(new Set());
        setSelectedActivityIds(new Set());
      }
      return !on;
    });
  }

  function toggleSelected(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleActivitySelected(id: string) {
    setSelectedActivityIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const selectedEntries = useMemo(
    () => completed.filter((e) => selectedIds.has(e.id)),
    [completed, selectedIds],
  );

  const selectedActivityEntries = useMemo(
    () => completedActivity.filter((e) => selectedActivityIds.has(e.id)),
    [completedActivity, selectedActivityIds],
  );

  const selectionCount =
    logTab === "work" ? selectedEntries.length : selectedActivityEntries.length;

  function clearSelection() {
    setSelectedIds(new Set());
    setSelectedActivityIds(new Set());
    setSelectMode(false);
  }

  function openEditActivity(entry: ActivityEntryWithActivity) {
    setEditingActivityEntry(entry);
    setActivitySheetOpen(true);
  }

  async function confirmDeleteActivityEntry() {
    if (!deleteActivityTarget) return;
    await deleteActivityEntry.mutateAsync(deleteActivityTarget.id);
    if (editingActivityEntry?.id === deleteActivityTarget.id) {
      setActivitySheetOpen(false);
      setEditingActivityEntry(null);
    }
    setDeleteActivityTarget(null);
  }

  async function applyBulkEdit(patch: BulkEditPatch) {
    let skipped = 0;
    for (const entry of selectedEntries) {
      if (entryEditPolicy(entry).sentInvoiced) {
        skipped++;
        continue;
      }
      await updateEntry.mutateAsync({
        id: entry.id,
        body: {
          ...(patch.description !== undefined
            ? { description: patch.description }
            : {}),
          ...(patch.projectId !== undefined
            ? { projectId: patch.projectId }
            : {}),
        },
      });
    }
    if (skipped > 0) toast.message(t.log.bulkEditSkipped);
    else toast.success(t.log.bulkEditDone);
    setSelectedIds(new Set());
    setSelectMode(false);
  }

  function requestDeleteEntry(entry: TimeEntry) {
    const policy = entryEditPolicy(entry);
    if (policy.sentInvoiced) {
      setDeleteBlockedOpen(true);
      return;
    }
    setDeleteTarget(entry);
  }

  async function confirmDeleteEntry() {
    if (!deleteTarget) return;
    await deleteEntry.mutateAsync(deleteTarget.id);
    if (editingEntry?.id === deleteTarget.id) {
      setSheetOpen(false);
      setEditingEntry(null);
    }
    setDeleteTarget(null);
  }

  const deleteTargetPolicy = deleteTarget
    ? entryEditPolicy(deleteTarget)
    : null;
  const rangeDates = logRangeSubtitle(range, from, to);
  const subtitleParts = [
    rangeDates ?? t.log.rangeAllTime,
    logTab === "work" && (workLoading || workError)
      ? workLoading
        ? t.common.loading
        : t.billing.loadError
      : `${t.log.exactDuration}: ${formatDurationClock(totalSeconds)}`,
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <TfTopbar
        title={t.nav.log}
        subtitle={subtitleParts.join(" · ")}
        actions={
          <>
            {selectionCount > 0 ? (
              <>
                <span className="text-sm font-semibold text-[var(--ink-2)]">
                  {t.log.selectedCount.replace(
                    "{count}",
                    String(selectionCount),
                  )}
                </span>
                {logTab === "work" ? (
                  <>
                    <button
                      type="button"
                      className="btn btn-light hover"
                      onClick={() => setBulkEditOpen(true)}
                    >
                      {t.log.bulkEdit}
                    </button>
                    {selectedEntries.length === 1 ? (
                      <button
                        type="button"
                        className="btn btn-light hover"
                        onClick={() => {
                          const entry = selectedEntries[0];
                          if (entry) duplicateEntry(entry);
                        }}
                      >
                        <Copy className="h-4 w-4" aria-hidden />
                        {t.log.duplicate}
                      </button>
                    ) : null}
                  </>
                ) : selectedActivityEntries.length === 1 ? (
                  <button
                    type="button"
                    className="btn btn-light hover"
                    onClick={() => {
                      const entry = selectedActivityEntries[0];
                      if (entry) openEditActivity(entry);
                    }}
                  >
                    <Pencil className="h-4 w-4" aria-hidden />
                    {t.log.bulkEdit}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="btn btn-light hover"
                  onClick={clearSelection}
                >
                  {t.log.cancelSelect}
                </button>
              </>
            ) : (logTab === "work" ? completed : completedActivity).length >
              0 ? (
              <button
                type="button"
                className={
                  selectMode ? "btn btn-dark hover" : "btn btn-light hover"
                }
                onClick={toggleSelectMode}
              >
                {selectMode ? (
                  <CheckSquare className="h-4 w-4" aria-hidden />
                ) : (
                  <Square className="h-4 w-4" aria-hidden />
                )}
                {t.log.select}
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn-dark hover lift"
              onClick={() => {
                if (logTab === "personal") {
                  setEditingActivityEntry(null);
                  setActivitySheetOpen(true);
                } else {
                  openCreateEntry();
                }
              }}
            >
              <Plus className="h-4 w-4" aria-hidden />
              {t.timer.addManual}
            </button>
          </>
        }
      />
      <div className="tf-body tf-log-body scroll min-h-0 flex-1">
        <div className="tf-toolbar">
          <Segmented
            value={logTab}
            onChange={(v) =>
              setSearchParams((previous) => {
                const next = new URLSearchParams(previous);
                if (v === "personal") next.set("tab", "personal");
                else next.delete("tab");
                return next;
              })
            }
            options={[
              { id: "work", label: t.nav.logWork },
              { id: "personal", label: t.nav.logPersonal },
            ]}
          />

          <LogRangePicker value={range} onChange={setRange} />
        </div>
        {logTab === "work" ? (
          <div className="tf-log-filters">
            <label>
              <span>{t.invoices.client}</span>
              <TfSelect
                aria-label={t.log.filterClient}
                value={clientId}
                displayValue={
                  clients.find((client) => client.id === clientId)?.name ??
                  t.log.allClients
                }
                onChange={(event) => setFilter("client", event.target.value)}
              >
                <option value="">{t.log.allClients}</option>
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.name}
                  </option>
                ))}
              </TfSelect>
            </label>
            <label>
              <span>{t.timer.project}</span>
              <TfSelect
                aria-label={t.log.filterProject}
                value={projectId}
                displayValue={
                  projectId === UNASSIGNED_PROJECT
                    ? t.timer.noProject
                    : (projects.find((project) => project.id === projectId)
                        ?.name ?? t.log.allProjects)
                }
                onChange={(event) => setFilter("project", event.target.value)}
              >
                <option value="">{t.log.allProjects}</option>
                {!clientId ? (
                  <option value={UNASSIGNED_PROJECT}>
                    {t.timer.noProject}
                  </option>
                ) : null}
                {availableProjects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </TfSelect>
            </label>
            {hasFilters ? (
              <button
                type="button"
                className="btn btn-light hover"
                onClick={clearFilters}
              >
                {t.log.clearFilters}
              </button>
            ) : null}
            {!workLoading && !workError ? (
              <p className="tf-log-result-count" role="status">
                {t.log.sessionsCount.replace(
                  "{count}",
                  String(completed.length),
                )}
              </p>
            ) : null}
          </div>
        ) : null}
        {logTab === "personal" ? (
          activityByDay.length === 0 ? (
            <p className="text-sm text-[var(--ink-3)]">{t.goals.noEntries}</p>
          ) : (
            <div className="flex flex-col gap-6 pb-6">
              {activityByDay.map(([dayKey, dayEntries]) => (
                <ActivityDayGroup
                  key={dayKey}
                  dayKey={dayKey}
                  timeZone={timeZone}
                  entries={dayEntries}
                  selectMode={selectMode}
                  selectedIds={selectedActivityIds}
                  onToggleSelect={toggleActivitySelected}
                  onEdit={openEditActivity}
                  onDelete={setDeleteActivityTarget}
                />
              ))}
            </div>
          )
        ) : workError ? (
          <p role="alert">
            {t.billing.loadError}{" "}
            <button
              className="btn btn-light"
              onClick={() =>
                workQueries.forEach((query) => void query.refetch())
              }
            >
              {t.billing.retry}
            </button>
          </p>
        ) : workLoading ? (
          <p role="status">{t.common.loading}</p>
        ) : days.length === 0 ? (
          <p className="text-sm text-[var(--ink-2)]">
            {hasFilters ? t.log.filteredEmpty : t.timer.empty}
          </p>
        ) : (
          <div className="flex flex-col gap-6 pb-6">
            {days.map(([dayKey, dayEntries]) => (
              <DayGroup
                key={dayKey}
                dayKey={dayKey}
                timeZone={timeZone}
                entries={dayEntries}
                projectById={projectById}
                selectMode={selectMode}
                selectedIds={selectedIds}
                onToggleSelect={toggleSelected}
                onEdit={(e) => {
                  setEditingEntry(e);
                  setEntryDraft(null);
                  setSheetOpen(true);
                }}
                onDuplicate={duplicateEntry}
                onDelete={requestDeleteEntry}
              />
            ))}
          </div>
        )}
      </div>

      <LogBulkEditModal
        open={bulkEditOpen}
        count={selectedEntries.length}
        projects={projects}
        loading={updateEntry.isPending}
        onClose={() => setBulkEditOpen(false)}
        onApply={applyBulkEdit}
      />
      <TimeEntrySheet
        open={sheetOpen}
        entry={editingEntry}
        initialDraft={entryDraft}
        projects={projects}
        onClose={() => {
          setSheetOpen(false);
          setEntryDraft(null);
        }}
        onSave={handleSaveEntry}
        onDelete={
          editingEntry
            ? async () => requestDeleteEntry(editingEntry)
            : undefined
        }
        loading={createEntry.isPending || updateEntry.isPending}
        deleteLoading={deleteEntry.isPending}
      />
      <ConfirmDialog
        open={deleteBlockedOpen}
        title={t.timer.deleteEntry}
        message={t.timer.deleteBlockedSent}
        alertOnly
        onConfirm={() => setDeleteBlockedOpen(false)}
        onClose={() => setDeleteBlockedOpen(false)}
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
      <ActivityEntrySheet
        open={activitySheetOpen}
        entry={editingActivityEntry}
        activities={activities}
        onClose={() => {
          setActivitySheetOpen(false);
          setEditingActivityEntry(null);
        }}
        onSave={async (values) => {
          if (editingActivityEntry) {
            await updateActivityEntry.mutateAsync({
              id: editingActivityEntry.id,
              body: values,
            });
          } else {
            await createActivityEntry.mutateAsync(values);
          }
          setActivitySheetOpen(false);
          setEditingActivityEntry(null);
        }}
        onDelete={
          editingActivityEntry
            ? async () => setDeleteActivityTarget(editingActivityEntry)
            : undefined
        }
        deleteLoading={deleteActivityEntry.isPending}
        loading={createActivityEntry.isPending || updateActivityEntry.isPending}
      />
      <ConfirmDialog
        open={deleteActivityTarget != null}
        title={t.timer.deleteEntry}
        message={t.goals.deleteEntryConfirm}
        onConfirm={() => void confirmDeleteActivityEntry()}
        onClose={() => setDeleteActivityTarget(null)}
        loading={deleteActivityEntry.isPending}
        destructive
      />
    </div>
  );
}
