import { useMemo, useState } from "react";
import { format, startOfDay, endOfDay, startOfWeek, endOfWeek } from "date-fns";
import { displayLocale } from "../../lib/locale";
import { Plus } from "lucide-react";
import { isTimerPaused } from "@timeflow/shared";
import type { Activity } from "@timeflow/shared";
import { TfTopbar, TfSearchPill } from "../../components/tf/TfTopbar";
import { GlassTimer } from "../../components/tf/GlassTimer";
import { ActivityStartList } from "./components/ActivityStartList";
import { GoalsDailyStats } from "./components/GoalsDailyStats";
import { GoalsBentoColumn } from "./components/GoalsBentoColumn";
import { ActivityModal } from "./components/ActivityModal";
import { ActivityEntrySheet } from "./components/ActivityEntrySheet";
import { TfModalPickActivity } from "./components/TfModalPickActivity";
import {
  useActivities,
  useActivityEntries,
  useCreateActivity,
  useUpdateActivity,
  useGoalsSummary,
  useRunningActivityEntry,
  useStartActivityTimer,
  useStopActivityTimer,
  usePauseActivityTimer,
  useResumeActivityTimer,
  useCreateActivityEntry,
  useUpdateActivityEntry,
} from "./hooks/useGoals";
import { useElapsedSeconds } from "../timer/hooks/useElapsed";
import { t } from "../../lib/i18n";

const WEEK_LABELS = ["L", "M", "X", "J", "V", "S", "D"];

function weekRange(): { from: number; to: number } {
  const now = new Date();
  return {
    from: startOfWeek(now, { weekStartsOn: 1 }).getTime(),
    to: endOfWeek(now, { weekStartsOn: 1 }).getTime(),
  };
}

export function GoalsPage() {
  const todayStart = startOfDay(new Date()).getTime();
  const todayEnd = endOfDay(new Date()).getTime();
  const { from, to } = weekRange();

  const { data: activities = [] } = useActivities();
  const { data: summary } = useGoalsSummary();
  const { data: running } = useRunningActivityEntry();
  const { data: weekEntries = [] } = useActivityEntries(from, to);

  const startTimer = useStartActivityTimer();
  const stopTimer = useStopActivityTimer();
  const pauseTimer = usePauseActivityTimer();
  const resumeTimer = useResumeActivityTimer();
  const createActivity = useCreateActivity();
  const updateActivity = useUpdateActivity();
  const createEntry = useCreateActivityEntry();
  const updateEntry = useUpdateActivityEntry();

  const isRunning = running != null && running.endedAt === null;
  const isPaused = running != null && isTimerPaused(running);
  const elapsed = useElapsedSeconds(
    running?.startedAt,
    isRunning,
    running?.pausedAt,
  );

  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
  const [entrySheetOpen, setEntrySheetOpen] = useState(false);
  const [pickActivityOpen, setPickActivityOpen] = useState(false);

  const weekDays = useMemo(() => {
    const chart = summary?.charts.hoursByDay ?? [];
    if (chart.length >= 7) {
      return chart.slice(-7).map((d, i) => ({
        label: WEEK_LABELS[i] ?? "?",
        seconds: d.seconds,
      }));
    }
    return WEEK_LABELS.map((label) => ({ label, seconds: 0 }));
  }, [summary?.charts.hoursByDay]);

  const todaySecondsByActivity = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of weekEntries) {
      if (
        e.endedAt == null ||
        e.startedAt < todayStart ||
        e.startedAt > todayEnd
      )
        continue;
      const sec = Math.floor((e.endedAt - e.startedAt) / 1000);
      map.set(e.activityId, (map.get(e.activityId) ?? 0) + sec);
    }
    return map;
  }, [weekEntries, todayStart, todayEnd]);

  const weekGoalSeconds = useMemo(() => {
    const total = activities.reduce(
      (s, a) => s + (a.weeklyGoalSeconds ?? 0),
      0,
    );
    return total > 0 ? total : null;
  }, [activities]);

  const top = summary?.topActivityToday;

  async function handleCreateActivity(values: {
    name: string;
    color: string;
    weeklyGoalSeconds?: number | null;
  }) {
    if (editingActivity) {
      await updateActivity.mutateAsync({
        id: editingActivity.id,
        body: values,
      });
    } else {
      await createActivity.mutateAsync(values);
    }
    setActivityModalOpen(false);
    setEditingActivity(null);
  }

  async function handleStartActivity(activityId: string) {
    await startTimer.mutateAsync({ activityId });
    setPickActivityOpen(false);
  }

  return (
    <>
      <div className="tf-page-hero flex min-h-0 flex-1 flex-col">
        <TfTopbar
          title={t.nav.goals}
          subtitle={format(new Date(), "EEEE, MMMM d", {
            locale: displayLocale,
          })}
          actions={
            <>
              <TfSearchPill />
              <button
                type="button"
                className="btn btn-dark hover lift"
                onClick={() => {
                  setEditingActivity(null);
                  setActivityModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden />
                {t.goals.createActivity}
              </button>
            </>
          }
        />

        <div className="tf-body tf-foco-body tf-focus-body flex w-full min-w-0 flex-col gap-4 lg:min-h-0 lg:flex-1 lg:flex-row">
          <div className="flex w-full min-w-0 flex-col gap-4 overflow-visible lg:min-h-0 lg:min-w-0 lg:flex-[1.15]">
            {isRunning && running ? (
              <GlassTimer
                mode="active-activity"
                description={running.description}
                activityName={running.activityName}
                activityColor={running.activityColor}
                elapsed={elapsed}
                paused={isPaused}
                onPause={() => void pauseTimer.mutateAsync(running.id)}
                onResume={() => void resumeTimer.mutateAsync(running.id)}
                onStop={() => void stopTimer.mutateAsync(running.id)}
                pausePending={pauseTimer.isPending || resumeTimer.isPending}
                stopPending={stopTimer.isPending}
              />
            ) : (
              <GlassTimer
                mode="standby"
                statusTrailing={t.goals.pickActivity}
                hint={t.goals.pickActivityHint}
                onStartRecording={() => setPickActivityOpen(true)}
              />
            )}

            <ActivityStartList
              activities={activities}
              todaySecondsByActivity={todaySecondsByActivity}
              onStart={(id) => void handleStartActivity(id)}
              onEditActivity={(a) => {
                setEditingActivity(a);
                setActivityModalOpen(true);
              }}
              disabled={startTimer.isPending || isRunning}
            />
            <GoalsDailyStats
              className="lg:hidden"
              todaySeconds={summary?.todaySeconds ?? 0}
              weekGoalSeconds={weekGoalSeconds}
              weekSeconds={summary?.weekSeconds ?? 0}
              topActivityName={top?.activityName ?? null}
              topActivitySeconds={top?.seconds ?? 0}
            />
          </div>

          <GoalsBentoColumn
            todaySeconds={summary?.todaySeconds ?? 0}
            weekSeconds={summary?.weekSeconds ?? 0}
            weekGoalSeconds={weekGoalSeconds}
            topActivityName={top?.activityName ?? null}
            topActivitySeconds={top?.seconds ?? 0}
            weekDays={weekDays}
            byActivity={summary?.byActivity ?? []}
            activities={activities}
            onCreateActivity={() => {
              setEditingActivity(null);
              setActivityModalOpen(true);
            }}
            onEditActivity={(a) => {
              setEditingActivity(a);
              setActivityModalOpen(true);
            }}
          />
        </div>
      </div>

      <ActivityModal
        open={activityModalOpen}
        activity={editingActivity}
        onClose={() => {
          setActivityModalOpen(false);
          setEditingActivity(null);
        }}
        onSubmit={handleCreateActivity}
        loading={createActivity.isPending || updateActivity.isPending}
      />

      <ActivityEntrySheet
        open={entrySheetOpen}
        entry={null}
        activities={activities}
        onClose={() => setEntrySheetOpen(false)}
        onSave={async (values) => {
          await createEntry.mutateAsync(values);
          setEntrySheetOpen(false);
        }}
        loading={createEntry.isPending || updateEntry.isPending}
      />

      <TfModalPickActivity
        open={pickActivityOpen}
        activities={activities}
        onClose={() => setPickActivityOpen(false)}
        onPick={(id) => void handleStartActivity(id)}
        onCreate={() => {
          setPickActivityOpen(false);
          setEditingActivity(null);
          setActivityModalOpen(true);
        }}
      />
    </>
  );
}
