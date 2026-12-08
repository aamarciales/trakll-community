import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { format, parse } from "date-fns";
import { displayLocale } from "../../lib/locale";
import { formatMoney } from "@finance/lib/format";
import type { MonthData } from "@finance/hooks/useDashboard";
import { useT } from "../../../../lib/i18n";

interface MonthlyTrendProps {
  data: MonthData[];
}

function CustomTooltip({
  active,
  payload,
  label,
  incomeLabel,
  expenseLabel,
}: {
  active?: boolean;
  payload?: Array<{ value: number; dataKey: string }>;
  label?: string;
  incomeLabel: string;
  expenseLabel: string;
}) {
  if (!active || !payload?.length || !label) return null;
  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-2 text-[12px] shadow-sm">
      <div className="mb-1 font-medium">{formatMonth(label)}</div>
      {payload.map((p) => (
        <div
          key={p.dataKey}
          className="font-mono"
          style={{
            color: p.dataKey === "income" ? "var(--rec)" : "var(--warm)",
          }}
        >
          {p.dataKey === "income" ? incomeLabel : expenseLabel}:{" "}
          {formatMoney(p.value, "USD")}
        </div>
      ))}
    </div>
  );
}

function formatMonth(monthStr: string): string {
  try {
    const d = parse(monthStr, "yyyy-MM", new Date());
    return format(d, "MMMM yyyy", { locale: displayLocale });
  } catch {
    return monthStr;
  }
}

export function MonthlyTrend({ data }: MonthlyTrendProps) {
  const f = useT().finance;
  const c = f.common;
  const chartData = data.map((d) => ({
    ...d,
    label: (() => {
      try {
        const dt = parse(d.month, "yyyy-MM", new Date());
        return format(dt, "MMM", { locale: displayLocale });
      } catch {
        return d.month;
      }
    })(),
  }));

  return (
    <div className="pt-panel p-5">
      <h3 className="mb-4 pt-section-heading">{f.dashboard.monthlyTrend}</h3>
      <div className="flex flex-wrap items-center gap-4 mb-4 text-xs text-text-muted">
        <span className="inline-flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-rec" />
          {c.income}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-warm" />
          {c.expense}
        </span>
        <span className="ml-auto font-mono">USD</span>
      </div>
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={chartData} barGap={2} barCategoryGap="20%">
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="var(--border)"
            vertical={false}
          />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: "var(--text-muted)" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: "var(--text-faint)" }}
            axisLine={false}
            tickLine={false}
            width={50}
            tickFormatter={(v: number) => `$${v}`}
          />
          <Tooltip
            content={
              <CustomTooltip incomeLabel={c.income} expenseLabel={c.expense} />
            }
          />
          <Bar
            dataKey="income"
            fill="var(--rec)"
            radius={[4, 4, 0, 0]}
            name={c.income}
          />
          <Bar
            dataKey="expenses"
            fill="var(--warm)"
            radius={[4, 4, 0, 0]}
            name={c.expense}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
