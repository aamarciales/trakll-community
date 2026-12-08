import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { format } from "date-fns";
import { parseLocalDateKey } from "../../../lib/civil-date";
import { displayLocale } from "../../../lib/locale";
import type { DashboardSummary } from "@timeflow/shared";
import { formatMoney, formatMoneyAxisTick } from "../../../lib/money";
import { t } from "../../../lib/i18n";
import {
  chartAxisTick,
  chartMargin,
  formatAxisHours,
  hoursYAxisConfig,
} from "../lib/chart-axis";

const tooltipStyle = {
  backgroundColor: "var(--card)",
  border: "1px solid var(--line)",
  borderRadius: 13,
  fontSize: 12,
  padding: "6px 10px",
};

function formatHours(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function DashboardCharts({
  data,
}: {
  data: DashboardSummary["charts"];
}) {
  const hoursData = data.hoursByDay.map((d) => ({
    label: format(parseLocalDateKey(d.date), "EEE", { locale: displayLocale }),
    seconds: d.seconds,
    hours: Math.round((d.seconds / 3600) * 10) / 10,
    hoursLabel: formatHours(d.seconds),
  }));

  const projectData = data.hoursByProject.map((p) => ({
    name: p.projectName,
    hours: Math.round((p.seconds / 3600) * 10) / 10,
    color: p.color,
  }));

  const maxHours = Math.max(...hoursData.map((d) => d.hours), 0);
  const hoursYAxis = hoursYAxisConfig(maxHours);

  return (
    <div className="tf-dashboard-charts">
      <section className="card">
        <h3 className="tf-section-heading mb-4">{t.dashboard.hoursChart}</h3>
        {hoursData.every((d) => d.seconds === 0) ? (
          <p className="text-sm text-[var(--ink-2)]">
            {t.dashboard.emptyChart}
          </p>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={hoursData} margin={chartMargin}>
              <XAxis
                dataKey="label"
                tick={chartAxisTick}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={chartAxisTick}
                axisLine={false}
                tickLine={false}
                width={40}
                domain={hoursYAxis.domain}
                ticks={hoursYAxis.ticks}
                tickCount={hoursYAxis.tickCount}
                tickFormatter={formatAxisHours}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(_v, _n, item) => [
                  (item as { payload?: { hoursLabel?: string } }).payload
                    ?.hoursLabel ?? "",
                  "",
                ]}
                labelFormatter={(label) => String(label)}
              />
              <Bar dataKey="hours" fill="var(--brand)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </section>

      {data.earningsByCurrency.map(({ currency, months }) => {
        const earningsData = months.map((month) => ({
          label: format(parseLocalDateKey(`${month.month}-01`), "MMM", {
            locale: displayLocale,
          }),
          amount: month.cents / 100,
          cents: month.cents,
        }));
        return (
          <section key={currency} className="card">
            <h3 className="tf-section-heading mb-4">
              {t.dashboard.earningsChart} · {currency}
            </h3>
            {earningsData.every((d) => d.cents === 0) ? (
              <p className="text-sm text-[var(--ink-2)]">
                {t.dashboard.noEarnings}
              </p>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={earningsData} margin={chartMargin}>
                  <XAxis
                    dataKey="label"
                    tick={chartAxisTick}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={chartAxisTick}
                    axisLine={false}
                    tickLine={false}
                    width={72}
                    tickFormatter={(v) =>
                      formatMoneyAxisTick(Math.round(Number(v) * 100), currency)
                    }
                    tickCount={4}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(_v, _n, item) => {
                      const cents =
                        (item as { payload?: { cents?: number } }).payload
                          ?.cents ?? 0;
                      return [formatMoney(cents, currency), ""];
                    }}
                  />
                  <Bar
                    dataKey="amount"
                    fill="var(--ink-2)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </section>
        );
      })}

      <section className="card">
        <h3 className="tf-section-heading mb-4">{t.dashboard.projectChart}</h3>
        {projectData.length === 0 ? (
          <p className="text-sm text-[var(--ink-2)]">
            {t.dashboard.emptyChart}
          </p>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie
                data={projectData}
                dataKey="hours"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={48}
                outerRadius={72}
                paddingAngle={2}
              >
                {projectData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(value, _n, props) => [
                  `${Number(value ?? 0)}h · ${(props as { payload?: { name?: string } }).payload?.name ?? ""}`,
                  "",
                ]}
              />
            </PieChart>
          </ResponsiveContainer>
        )}
        {projectData.length > 0 ? (
          <ul className="tf-chart-legend">
            {projectData.map((project) => (
              <li key={project.name}>
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ background: project.color }}
                />
                <span>{project.name}</span>
                <span className="fig">{formatAxisHours(project.hours)}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  );
}
