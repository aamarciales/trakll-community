import { Play, Pencil } from "lucide-react";
import type { Activity } from "@timeflow/shared";
import { Glyph } from "../../../components/tf/Glyph";
import { formatDurationShort } from "../../../lib/format-display";
import { t } from "../../../lib/i18n";

type ActivityStartListProps = {
  activities: Activity[];
  todaySecondsByActivity: Map<string, number>;
  onStart: (activityId: string) => void;
  onEditActivity: (activity: Activity) => void;
  disabled?: boolean;
};

export function ActivityStartList({
  activities,
  todaySecondsByActivity,
  onStart,
  onEditActivity,
  disabled,
}: ActivityStartListProps) {
  return (
    <div className="card tf-task-list flex flex-col p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="tf-section-heading">{t.goals.startActivity}</span>
        <span className="text-xs font-semibold text-[var(--ink-3)]">
          {activities.length} {t.foco.tasks}
        </span>
      </div>
      {activities.length === 0 ? (
        <p className="text-sm text-[var(--ink-3)]">{t.goals.emptyActivities}</p>
      ) : (
        <ul className="flex flex-col gap-2 lg:scroll lg:min-h-0 lg:flex-1">
          {activities.map((activity) => {
            const seconds = todaySecondsByActivity.get(activity.id) ?? 0;
            return (
              <li key={activity.id}>
                <div className="tf-task-row hover flex items-center gap-[11px] rounded-[11px] px-2 py-[7px]">
                  <Glyph
                    label={activity.name}
                    color={activity.color}
                    size={32}
                    radius={9}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-semibold">
                      {activity.name}
                    </p>
                    <p className="fig text-[11.5px] font-bold text-[var(--ink-2)]">
                      {seconds > 0 ? formatDurationShort(seconds) : "0:00"}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="tf-x hover shrink-0"
                    style={{ width: 32, height: 32, borderRadius: 9 }}
                    aria-label={t.common.edit}
                    onClick={() => onEditActivity(activity)}
                  >
                    <Pencil
                      className="h-[15px] w-[15px] text-[var(--ink-2)]"
                      strokeWidth={1.9}
                      aria-hidden
                    />
                  </button>
                  <button
                    type="button"
                    className="tf-x hover shrink-0"
                    style={{ width: 32, height: 32, borderRadius: 9 }}
                    aria-label={t.goals.startActivity}
                    disabled={disabled}
                    onClick={() => onStart(activity.id)}
                  >
                    <Play
                      className="h-[15px] w-[15px] text-[var(--ink-2)]"
                      strokeWidth={1.9}
                      aria-hidden
                    />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
