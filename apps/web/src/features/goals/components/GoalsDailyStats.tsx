import { cn } from "../../../lib/cn";
import { GoalRing } from "../../foco/components/GoalRing";
import { formatDurationHuman } from "../../../lib/format-display";
import { t } from "../../../lib/i18n";

type GoalsDailyStatsProps = {
  todaySeconds: number;
  weekGoalSeconds: number | null;
  weekSeconds: number;
  topActivityName: string | null;
  topActivitySeconds: number;
  className?: string;
};

export function GoalsDailyStats({
  todaySeconds,
  weekGoalSeconds,
  weekSeconds,
  topActivityName,
  topActivitySeconds,
  className,
}: GoalsDailyStatsProps) {
  const goalPct =
    weekGoalSeconds != null && weekGoalSeconds > 0
      ? weekSeconds / weekGoalSeconds
      : 0;
  const goalRemaining =
    weekGoalSeconds != null ? Math.max(0, weekGoalSeconds - weekSeconds) : 0;

  return (
    <div
      className={cn(
        "tf-bento-row tf-bento-daily flex w-full min-w-0 shrink-0 gap-3.5",
        className,
      )}
    >
      <div className="card flex min-w-0 w-full flex-col justify-center px-[18px] py-4 lg:flex-1">
        <span className="eyebrow text-[10px]">{t.goals.timeToday}</span>
        <span className="fig mt-2 text-[28px] font-extrabold tracking-[-0.02em] max-lg:text-2xl">
          {formatDurationHuman(todaySeconds)}
        </span>
      </div>
      <div className="card flex min-w-0 w-full items-center gap-3.5 px-4 py-3.5 lg:flex-[1.2]">
        {weekGoalSeconds != null && weekGoalSeconds > 0 ? (
          <>
            <GoalRing value={goalPct} />
            <div className="min-w-0 flex-1">
              <span className="eyebrow text-[10px]">{t.goals.weeklyGoal}</span>
              <p className="fig mt-1 text-[17px] font-extrabold leading-tight max-lg:text-base">
                {formatDurationHuman(weekSeconds)}{" "}
                <span className="font-bold text-[var(--ink-3)]">
                  / {formatDurationHuman(weekGoalSeconds)}
                </span>
              </p>
              {goalRemaining > 0 ? (
                <p className="mt-0.5 text-[11.5px] text-[var(--ink-2)]">
                  {t.foco.remaining} {formatDurationHuman(goalRemaining)}
                </p>
              ) : null}
            </div>
          </>
        ) : (
          <div className="min-w-0 flex-1">
            <span className="eyebrow text-[10px]">{t.goals.topToday}</span>
            {topActivityName ? (
              <>
                <p className="mt-2 truncate text-base font-bold">
                  {topActivityName}
                </p>
                <p className="fig mt-1 text-sm font-bold text-[var(--ink-2)]">
                  {formatDurationHuman(topActivitySeconds)}
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-[var(--ink-3)]">
                {t.goals.noneToday}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
