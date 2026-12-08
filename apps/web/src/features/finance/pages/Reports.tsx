import { ChevronRight } from "lucide-react";
import { Segmented } from "@finance/components/common/Segmented";
import { useState } from "react";
import { PageHeader } from "@finance/components/layout/PageHeader";
import { useReports, type PeriodType } from "@finance/hooks/useReports";
import { useSettings } from "@finance/hooks/useSettings";
import { isTitheEnabled } from "@finance/lib/tithe";
import { useT } from "../../../lib/i18n";

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);
}

function formatCop(amount: number): string {
  return `$${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(amount)} COP`;
}

export default function ReportsPage() {
  const t = useT();
  const f = t.finance;
  const { settings } = useSettings();
  const titheEnabled = isTitheEnabled(settings);
  const [periodType, setPeriodType] = useState<PeriodType>("month");
  const { periods, loading, error } = useReports(periodType);

  const PERIOD_TABS = [
    { id: "month" as const, label: f.dashboard.periodMonthly },
    { id: "quarter" as const, label: f.reports.periodQuarterly },
    { id: "semester" as const, label: f.reports.periodSemester },
    { id: "year" as const, label: f.reports.periodYearly },
  ];

  if (loading) {
    return (
      <>
        <PageHeader title={f.reports.title} subtitle={f.reports.subtitle} />
        <div className="py-10 text-center text-text-muted">
          {f.reports.loadingReports}
        </div>
      </>
    );
  }

  if (error) {
    return (
      <>
        <PageHeader title={f.reports.title} subtitle={f.reports.subtitle} />
        <div className="py-10 text-center text-danger-strong">{error}</div>
      </>
    );
  }

  return (
    <>
      <PageHeader title={f.reports.title} subtitle={f.reports.subtitleSplit} />

      <div className="mb-6">
        <Segmented
          value={periodType}
          onChange={(id) => setPeriodType(id as PeriodType)}
          options={PERIOD_TABS}
        />
      </div>

      <div className="space-y-6">
        {periods.length === 0 ? (
          <div className="py-10 text-center text-[13px] text-text-muted">
            {f.reports.noTransactions}
          </div>
        ) : (
          periods.map((period, index) => (
            <details
              key={`${periodType}:${period.sortKey}`}
              className="pt-panel pt-period overflow-hidden"
              open={index === 0}
            >
              <summary>
                <ChevronRight className="h-4 w-4 shrink-0 text-text-muted" />
                <span className="text-sm font-semibold">{period.label}</span>
                <span className="ml-auto text-right">
                  <span className="block text-xs text-text-muted">
                    {f.reports.netCashFlow}
                  </span>
                  <span
                    className={`block font-mono text-base ${period.netBalance >= 0 ? "text-rec" : "text-danger-strong"}`}
                  >
                    {formatUsd(period.netBalance)}
                  </span>
                  <span className="block text-xs text-text-muted font-mono">
                    {formatCop(period.netBalanceCop)}
                  </span>
                </span>
              </summary>

              <div className="p-5">
                <div className="pt-report-metrics">
                  <MetricCard
                    label={f.reports.totalIncome}
                    usd={period.income}
                    cop={period.incomeCop}
                    isPositive={true}
                  />
                  <MetricCard
                    label={f.reports.totalExpenses}
                    usd={period.expense}
                    cop={period.expenseCop}
                  />
                  <MetricCard
                    label={f.reports.debtPayments}
                    usd={period.debt}
                    cop={period.debtCop}
                  />
                  {titheEnabled && (
                    <MetricCard
                      label={f.reports.titheOfferings}
                      usd={period.tithe}
                      cop={period.titheCop}
                    />
                  )}
                </div>
              </div>
            </details>
          ))
        )}
      </div>
    </>
  );
}

function MetricCard({
  label,
  usd,
  cop,
  isPositive,
}: {
  label: string;
  usd: number;
  cop: number;
  isPositive?: boolean;
}) {
  if (usd === 0 && cop === 0) {
    return (
      <div className="min-w-0 py-2">
        <div className="mb-2 text-xs text-text-muted">{label}</div>
        <div className="font-mono text-[14px] text-text-faint">-</div>
      </div>
    );
  }

  return (
    <div className="min-w-0 py-2">
      <div className="mb-2 text-xs text-text-muted">{label}</div>
      <div
        className={`font-mono text-base font-medium ${isPositive ? "text-rec" : "text-text"}`}
      >
        {formatUsd(usd)}
      </div>
      <div className="mt-1 text-[11px] text-text-faint">{formatCop(cop)}</div>
    </div>
  );
}
