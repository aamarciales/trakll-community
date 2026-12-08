import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import type { CurrencyAmount, ProjectWithClient } from "@timeflow/shared";
import { Glyph } from "../../../components/tf/Glyph";
import { WeekBarChart } from "./WeekBarChart";
import { FocoDailyStats } from "./FocoDailyStats";
import {
  formatDurationHuman,
  formatMoneyExact,
} from "../../../lib/format-display";
import { t } from "../../../lib/i18n";

type FocoBentoColumnProps = {
  todayMoney: (CurrencyAmount & { delta?: string | null })[];
  todaySeconds: number;
  goalPct: number;
  goalRemaining: number;
  weekSeconds: number;
  weekDays: { label: string; seconds: number }[];
  receivableMoney: CurrencyAmount[];
  receivableCount: number;
  monthMoney: (CurrencyAmount & { delta?: string | null })[];
  monthLabel: string;
  projects: ProjectWithClient[];
  projectHours: Map<string, number>;
  unbilledByProject: Map<string, number>;
};

export function FocoBentoColumn({
  todayMoney,
  todaySeconds,
  goalPct,
  goalRemaining,
  weekSeconds,
  weekDays,
  receivableMoney,
  receivableCount,
  monthMoney,
  monthLabel,
  projects,
  projectHours,
  unbilledByProject,
}: FocoBentoColumnProps) {
  return (
    <aside
      className="flex w-full shrink-0 flex-col gap-3.5 lg:min-h-0 lg:min-w-0 lg:flex-[0.95]"
      aria-label={t.foco.stats}
    >
      <FocoDailyStats
        className="hidden lg:flex"
        todayMoney={todayMoney}
        todaySeconds={todaySeconds}
        goalPct={goalPct}
        goalRemaining={goalRemaining}
      />

      <div className="card flex h-[150px] flex-col px-[18px] py-4">
        <div className="flex items-baseline justify-between">
          <span className="eyebrow text-[10px]">{t.foco.thisWeek}</span>
          <span className="fig text-[13.5px] font-extrabold">
            {formatDurationHuman(weekSeconds)}
          </span>
        </div>
        <div className="mt-3.5 flex flex-1">
          <WeekBarChart
            days={weekDays}
            todayIndex={(new Date().getDay() + 6) % 7}
          />
        </div>
      </div>

      <div className="tf-bento-row flex w-full min-w-0 gap-3.5">
        <div className="card flex min-w-0 w-full flex-col justify-center px-[18px] py-4 lg:flex-1">
          <span className="eyebrow text-[10px]">{t.billing.outstanding}</span>
          <MoneyFigures amounts={receivableMoney} />
          <p className="mt-1 text-xs text-[var(--ink-2)]">
            {t.billing.allHistory}
          </p>
          {receivableCount > 0 ? (
            <span className="mt-1 text-xs font-semibold text-[var(--amber)]">
              {receivableCount}{" "}
              {receivableCount === 1 ? t.foco.invoice : t.foco.invoices}
            </span>
          ) : null}
        </div>
        <div className="card flex min-w-0 w-full flex-col justify-center px-[18px] py-4 lg:flex-1">
          <span className="eyebrow text-[10px]">
            {t.billing.collectedMonth} · {monthLabel}
          </span>
          <MoneyFigures amounts={monthMoney} />
        </div>
      </div>

      <div className="card flex flex-col px-[18px] py-4 lg:min-h-0 lg:flex-1">
        <div className="mb-3 flex items-center justify-between">
          <span className="tf-section-heading">{t.billing.projectMonth}</span>
          <Link
            to="/projects"
            state={{ create: true }}
            className="hover inline-flex items-center gap-1 rounded-[7px] px-1 py-0.5 text-xs font-semibold text-[var(--ink)]"
          >
            <Plus className="h-[13px] w-[13px] stroke-[2.2]" aria-hidden />
            {t.foco.newShort}
          </Link>
        </div>
        <ul className="flex flex-col gap-2 lg:min-h-0 lg:flex-1 lg:overflow-hidden">
          {projects.slice(0, 5).map((project) => {
            const seconds = projectHours.get(project.id) ?? 0;
            const unbilled = unbilledByProject.get(project.id) ?? 0;
            return (
              <li key={project.id}>
                <Link
                  to={`/projects/${project.id}`}
                  className="hover flex items-center gap-[11px] rounded-[11px] px-2 py-[7px]"
                >
                  <Glyph
                    label={project.name}
                    color={project.color}
                    size={32}
                    radius={9}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-semibold">
                      {project.name}
                    </p>
                    <p className="truncate text-[11.5px] text-[var(--ink-2)]">
                      {project.clientName}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="fig text-[13px] font-bold">
                      {formatMoneyExact(unbilled, project.clientCurrency)}{" "}
                      <small>{project.clientCurrency}</small>
                    </p>
                    <p className="fig text-[11px] text-[var(--ink-2)]">
                      {formatDurationHuman(seconds)} ·{" "}
                      {t.billing.tracked.toLowerCase()}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </aside>
  );
}

function MoneyFigures({
  amounts,
}: {
  amounts: (CurrencyAmount & { delta?: string | null })[];
}) {
  return (
    <div className="mt-2 flex flex-col gap-1">
      {amounts.length === 0 ? (
        <span className="text-sm text-[var(--ink-2)]">
          {t.billing.zeroAmount}
        </span>
      ) : (
        amounts.map(({ currency, cents, delta }) => (
          <div key={currency}>
            <span className="fig text-2xl font-extrabold tracking-[-0.02em]">
              {formatMoneyExact(cents, currency)}{" "}
              <small className="text-xs">{currency}</small>
            </span>
            {delta ? (
              <p className="mt-1 text-xs font-semibold text-[var(--rec)]">
                {delta} {t.billing.versusPreviousMonth}
              </p>
            ) : null}
          </div>
        ))
      )}
    </div>
  );
}
