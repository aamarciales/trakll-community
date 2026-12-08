import type { CurrencyAmount } from "@timeflow/shared";
import { cn } from "../../../lib/cn";
import { GoalRing } from "./GoalRing";
import {
  formatDurationHuman,
  formatMoneyExact,
} from "../../../lib/format-display";
import { DEFAULT_DAILY_GOAL_SECONDS } from "../../../lib/foco-stats";
import { t } from "../../../lib/i18n";

type FocoDailyStatsProps = {
  todayMoney: (CurrencyAmount & { delta?: string | null })[];
  todaySeconds: number;
  goalPct: number;
  goalRemaining: number;
  className?: string;
};

/** Ganado hoy + Meta del día — shown below timer on mobile, in bento on desktop. */
export function FocoDailyStats({
  todayMoney,
  todaySeconds,
  goalPct,
  goalRemaining,
  className,
}: FocoDailyStatsProps) {
  return (
    <div
      className={cn(
        "tf-bento-row tf-bento-daily flex w-full min-w-0 shrink-0 gap-3.5",
        className,
      )}
    >
      <div className="card flex min-w-0 w-full flex-col justify-center px-[18px] py-4 lg:flex-1">
        <span className="eyebrow text-[10px]">{t.billing.workToday}</span>
        <div className="mt-2 flex min-w-0 flex-col gap-1">
          {todayMoney.length === 0 ? (
            <span className="text-sm text-[var(--ink-2)]">
              {t.billing.zeroAmount}
            </span>
          ) : (
            todayMoney.map(({ currency, cents, delta }) => (
              <div
                key={currency}
                className="flex flex-wrap items-baseline gap-2"
              >
                <span className="fig text-2xl font-extrabold tracking-[-0.02em]">
                  {formatMoneyExact(cents, currency)}{" "}
                  <small className="text-xs">{currency}</small>
                </span>
                {delta ? (
                  <span className="text-xs font-bold text-[var(--rec)]">
                    {delta} {t.billing.versusYesterday}
                  </span>
                ) : null}
              </div>
            ))
          )}
        </div>
        <p className="mt-1 text-xs text-[var(--ink-2)]">
          {formatDurationHuman(todaySeconds)} ·{" "}
          {t.billing.completedSessions.toLowerCase()}
        </p>
      </div>

      <div className="card flex min-w-0 w-full items-center gap-3.5 px-4 py-3.5 lg:flex-[1.2]">
        <GoalRing value={goalPct} />
        <div className="min-w-0 flex-1">
          <span className="eyebrow text-[10px]">{t.foco.dailyGoal}</span>
          <p className="fig mt-1 text-[17px] font-extrabold leading-tight max-lg:text-base">
            {formatDurationHuman(todaySeconds)}{" "}
            <span className="font-bold text-[var(--ink-3)]">
              / {formatDurationHuman(DEFAULT_DAILY_GOAL_SECONDS)}
            </span>
          </p>
          {goalRemaining > 0 ? (
            <p className="mt-0.5 text-[11.5px] text-[var(--ink-2)]">
              {t.foco.remaining} {formatDurationHuman(goalRemaining)}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
