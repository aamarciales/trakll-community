import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { formatMoney } from "@finance/lib/format";
import { EmptyState } from "@finance/components/common/EmptyState";
import type { CategoryExpense } from "@finance/hooks/useDashboard";
import { useT } from "../../../../lib/i18n";

interface ExpensesByCategoryProps {
  data: CategoryExpense[];
}

function CustomTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: CategoryExpense }>;
}) {
  if (!active || !payload?.[0]) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-2 text-[12px] shadow-sm">
      <div className="flex items-center gap-1.5">
        <span
          className="inline-block h-2 w-2 rounded-full"
          style={{ backgroundColor: item.color }}
        />
        <span className="font-medium">{item.name}</span>
      </div>
      <div className="mt-0.5 font-mono text-text-muted">
        {formatMoney(item.amount, "USD")}
      </div>
    </div>
  );
}

export function ExpensesByCategory({ data }: ExpensesByCategoryProps) {
  const f = useT().finance;

  if (data.length === 0) {
    return (
      <div className="pt-panel p-5">
        <h3 className="mb-4 pt-section-heading">
          {f.dashboard.expensesByCategory}
        </h3>
        <EmptyState
          title={f.dashboard.noExpenses}
          description={f.dashboard.noExpensesMonth}
        />
      </div>
    );
  }

  const total = data.reduce((s, d) => s + d.amount, 0);

  return (
    <div className="pt-panel p-5">
      <h3 className="mb-4 pt-section-heading">
        {f.dashboard.expensesByCategory}
      </h3>
      <ResponsiveContainer width="100%" height={148}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={42}
            outerRadius={64}
            paddingAngle={2}
            dataKey="amount"
            stroke="none"
          >
            {data.map((entry, i) => (
              <Cell key={i} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip content={<CustomTooltip />} />
        </PieChart>
      </ResponsiveContainer>
      <div className="mt-4 space-y-1.5">
        {data.map((item) => {
          const pct =
            total > 0 ? ((item.amount / total) * 100).toFixed(0) : "0";
          return (
            <div
              key={item.name}
              className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 items-start text-xs"
            >
              <div className="flex items-start gap-2 min-w-0">
                <span
                  className="inline-block h-2 w-2 shrink-0 mt-1 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-text-muted">{item.name}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono">
                  {formatMoney(item.amount, "USD")}
                </span>
                <span className="w-8 text-right text-text-faint">{pct}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
