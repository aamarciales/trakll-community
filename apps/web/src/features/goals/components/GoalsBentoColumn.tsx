import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import type { Activity, GoalsActivityBreakdown } from "@timeflow/shared";
import { Glyph } from "../../../components/tf/Glyph";
import { GoalRing } from "../../foco/components/GoalRing";
import { WeekBarChart } from "../../foco/components/WeekBarChart";
import { GoalsDailyStats } from "./GoalsDailyStats";
import { formatDurationHuman } from "../../../lib/format-display";
import { t } from "../../../lib/i18n";

type GoalsBentoColumnProps = {
  todaySeconds: number;
  weekSeconds: number;
  weekGoalSeconds: number | null;
  topActivityName: string | null;
  topActivitySeconds: number;
  weekDays: { label: string; seconds: number }[];
  byActivity: GoalsActivityBreakdown[];
  activities: Activity[];
  onCreateActivity: () => void;
  onEditActivity: (activity: Activity) => void;
};

export function GoalsBentoColumn({
  todaySeconds,
  weekSeconds,
  weekGoalSeconds,
  topActivityName,
  topActivitySeconds,
  weekDays,
  byActivity,
  activities,
  onCreateActivity,
  onEditActivity,
}: GoalsBentoColumnProps) {
  return (
    <aside
      className="flex w-full shrink-0 flex-col gap-3.5 lg:min-h-0 lg:min-w-0 lg:flex-[0.95]"
      aria-label={t.goals.title}
    >
      <GoalsDailyStats
        className="hidden lg:flex"
        todaySeconds={todaySeconds}
        weekGoalSeconds={weekGoalSeconds}
        weekSeconds={weekSeconds}
        topActivityName={topActivityName}
        topActivitySeconds={topActivitySeconds}
      />

      <div className="card flex h-[150px] flex-col px-[18px] py-4">
        <div className="flex items-baseline justify-between">
          <span className="eyebrow text-[10px]">{t.goals.timeWeek}</span>
          <span className="fig text-[13.5px] font-extrabold">
            {formatDurationHuman(weekSeconds)}
          </span>
        </div>
        <div className="mt-3.5 flex flex-1">
          <WeekBarChart days={weekDays} />
        </div>
      </div>

      <div className="card flex flex-col px-[18px] py-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="tf-section-heading">{t.goals.activities}</h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onCreateActivity}
          >
            <Plus className="h-4 w-4" aria-hidden />
            {t.foco.newShort}
          </button>
        </div>
        {activities.length === 0 ? (
          <p className="text-sm text-[var(--ink-2)]">
            {t.goals.emptyActivities}
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-[var(--line)]">
            {activities.map((activity) => {
              const row = byActivity.find(
                (item) => item.activityId === activity.id,
              );
              const seconds = row?.seconds ?? 0;
              const goal = activity.weeklyGoalSeconds;
              return (
                <li key={activity.id}>
                  <button
                    type="button"
                    className="hover flex w-full items-center gap-3 rounded-[11px] py-3 text-left"
                    onClick={() => onEditActivity(activity)}
                  >
                    <Glyph
                      label={activity.name}
                      color={activity.color}
                      size={32}
                      radius={9}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        {activity.name}
                      </p>
                      <p className="fig text-xs text-[var(--ink-2)]">
                        {formatDurationHuman(seconds)}
                        {goal != null ? ` / ${formatDurationHuman(goal)}` : ""}
                      </p>
                    </div>
                    {goal != null && goal > 0 ? (
                      <GoalRing value={seconds / goal} />
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <Link
          to="/log?tab=personal"
          className="hover mt-3 text-center text-xs font-semibold text-[var(--ink-2)]"
        >
          {t.goals.viewFullLog} →
        </Link>
      </div>
    </aside>
  );
}
