import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { TfTopbar } from "../../components/tf/TfTopbar";
import { useDashboardSummary } from "./hooks/useDashboard";
import { DashboardCharts } from "./components/DashboardCharts";
import { formatDuration, formatMoney } from "../../lib/money";
import { t } from "../../lib/i18n";

function pctChange(current: number, previous: number): string | null {
  if (previous === 0) return current > 0 ? "+100%" : null;
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return "0%";
  return pct > 0 ? `+${pct}%` : `${pct}%`;
}

export function DashboardPage() {
  const { data, isLoading } = useDashboardSummary();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <TfTopbar
        title={t.dashboard.title}
        subtitle={t.dashboard.overview}
        actions={
          <Link to="/log" className="btn btn-light hover">
            {t.nav.log}
            <ArrowUpRight className="h-4 w-4" aria-hidden />
          </Link>
        }
      />
      <div className="tf-body scroll min-h-0 flex-1">
        {isLoading || !data ? (
          <p className="text-sm text-[var(--ink-2)]">{t.common.loading}</p>
        ) : (
          <>
            <div className="tf-dashboard-metrics">
              <section className="card">
                <h2 className="tf-dashboard-label">
                  {t.dashboard.hoursTracked}
                </h2>
                <p className="tf-dashboard-value fig">
                  {formatDuration(data.kpis.hoursTrackedSeconds)}
                </p>
                <p className="mt-2 text-sm text-[var(--ink-2)]">
                  {t.dashboard.thisWeek}
                </p>
              </section>
              <section className="card">
                <h2 className="tf-dashboard-label">{t.dashboard.unbilled}</h2>
                {data.kpis.moneyByCurrency.map((money) => (
                  <p
                    key={money.currency}
                    className="fig mt-3 text-2xl font-bold text-[var(--amber)]"
                  >
                    {formatMoney(money.unbilledCents, money.currency)}{" "}
                    <small className="text-xs font-medium">
                      {money.currency}
                    </small>
                  </p>
                ))}
                <p className="mt-2 text-sm text-[var(--ink-2)]">
                  {t.dashboard.unbilledHint}
                </p>
              </section>
              {data.kpis.moneyByCurrency.map((money) => {
                const delta = pctChange(
                  money.earningsCents,
                  money.earningsPrevCents,
                );
                return (
                  <section
                    key={money.currency}
                    className="card flex flex-wrap items-end justify-between gap-4"
                  >
                    <div>
                      <h2 className="tf-dashboard-label">
                        {t.dashboard.earnings} · {money.currency}
                      </h2>
                      <p className="fig mt-2 text-2xl font-bold">
                        {formatMoney(money.earningsCents, money.currency)}
                      </p>
                    </div>
                    {delta ? (
                      <div className="text-right">
                        <p className="text-xs text-[var(--ink-2)]">
                          {t.dashboard.vsLastMonth}
                        </p>
                        <p
                          className={`fig text-sm font-semibold ${money.earningsCents >= money.earningsPrevCents ? "text-[var(--rec)]" : "text-[var(--stop)]"}`}
                        >
                          {delta}
                        </p>
                        <p className="fig text-xs text-[var(--ink-2)]">
                          {formatMoney(money.earningsPrevCents, money.currency)}
                        </p>
                      </div>
                    ) : null}
                  </section>
                );
              })}
            </div>
            <DashboardCharts data={data.charts} />
          </>
        )}
      </div>
    </div>
  );
}
