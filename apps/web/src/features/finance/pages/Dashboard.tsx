import { Link } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { displayLocale } from "../lib/locale";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Heart,
  ArrowRight,
  Paperclip,
  Banknote,
} from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@finance/components/layout/PageHeader";
import { Segmented } from "@finance/components/common/Segmented";
import { Money } from "@finance/components/common/Money";
import { CapitalDetailDialog } from "@finance/components/common/CapitalDetailDialog";
import { KpiCard } from "@finance/components/kpi/KpiCard";
import { ExpensesByCategory } from "@finance/components/charts/ExpensesByCategory";
import { MonthlyTrend } from "@finance/components/charts/MonthlyTrend";
import {
  useDashboard,
  type EnrichedTransaction,
  type DashboardPeriod,
} from "@finance/hooks/useDashboard";
import {
  displayCategoryName,
  displayTransactionConcept,
} from "@finance/lib/category-display";
import { isInflowTransaction } from "@finance/lib/tx-polarity";
import { formatSecondaryAmount } from "@finance/lib/format";
import { isTitheEnabled } from "@finance/lib/tithe";
import { useSettings } from "@finance/hooks/useSettings";
import { useUser } from "@clerk/react";
import { useOpenAuthenticatedFile } from "@finance/hooks/useAuthenticatedFile";
import { useT, fmt } from "../../../lib/i18n";

export default function DashboardPage() {
  const t = useT();
  const f = t.finance;
  const c = f.common;
  const { settings } = useSettings();
  const [period, setPeriod] = useState<DashboardPeriod>("this-month");
  const [capitalDetailOpen, setCapitalDetailOpen] = useState(false);
  const data = useDashboard(period);
  const { user } = useUser();

  const now = new Date();
  const hour = now.getHours();
  const greeting =
    hour < 12
      ? f.dashboard.subtitleMorning
      : hour < 19
        ? f.dashboard.subtitleAfternoon
        : f.dashboard.subtitleEvening;
  const monthLabel = format(now, "LLLL yyyy", { locale: displayLocale });
  const month = monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1);

  const PERIOD_LABELS: Record<DashboardPeriod, string> = {
    "this-month": month,
    "last-month": f.dashboard.periodLastMonth,
    "this-week": f.dashboard.periodThisWeek,
    quarter: f.dashboard.periodQuarterly,
    semester: f.dashboard.periodSemester,
    year: f.dashboard.periodYearly,
    all: f.dashboard.periodAllTime,
  };

  const name = user?.firstName || settings?.displayName || c.user;

  const secondaryCurrency = settings?.secondaryCurrency ?? "COP";
  const titheEnabled = isTitheEnabled(settings);

  function formatLocal(amount: number): string {
    return formatSecondaryAmount(amount, secondaryCurrency);
  }

  const PERIOD_TABS: { value: DashboardPeriod; label: string }[] = [
    { value: "this-month", label: f.dashboard.periodMonthly },
    { value: "this-week", label: f.dashboard.periodWeekly },
    { value: "quarter", label: f.dashboard.periodQuarterly },
    { value: "semester", label: f.dashboard.periodSemester },
    { value: "year", label: f.dashboard.periodYearly },
    { value: "all", label: f.dashboard.periodAllTime },
  ];

  return (
    <>
      <PageHeader
        title={
          <>
            {greeting}, <span className="font-semibold text-brand">{name}</span>
            .
          </>
        }
        subtitle={`${PERIOD_LABELS[period]} · ${f.dashboard.financialSummary}`}
      />

      {data.loading ? (
        <div className="py-10 text-center text-text-muted">{c.loading}</div>
      ) : (
        <div className="space-y-6">
          <PeriodTabs
            value={period}
            onChange={setPeriod}
            options={PERIOD_TABS}
          />

          <div className="pt-panel pt-metrics">
            <KpiCard
              primary
              label={f.dashboard.periodBalance}
              hint={f.dashboard.periodBalanceHint}
              amount={data.totalBalance}
              currency="USD"
              secondary={formatLocal(data.totalBalanceCop)}
              icon={Wallet}
              tone={data.totalBalance >= 0 ? "brand" : "danger"}
            />
            <KpiCard
              label={f.dashboard.periodIncome}
              amount={data.monthIncome}
              currency="USD"
              secondary={formatLocal(data.monthIncomeCop)}
              icon={TrendingUp}
              tone="brand"
            />
            <KpiCard
              label={f.dashboard.periodExpenses}
              amount={data.monthExpenses}
              currency="USD"
              secondary={formatLocal(data.monthExpensesCop)}
              icon={TrendingDown}
              tone="warm"
            />
          </div>

          <div className="pt-dashboard-grid">
            <div className="min-w-0 space-y-6">
              <section className="pt-panel overflow-hidden">
                <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
                  <div>
                    <h2 className="pt-section-heading">
                      {f.dashboard.recentActivity}
                    </h2>
                    <p className="text-xs text-text-muted mt-1">
                      {fmt(f.dashboard.transactionsRecent, {
                        count: data.recentTransactions.length,
                      })}
                    </p>
                  </div>
                  <Link
                    to="/finance/transactions"
                    className="inline-flex min-h-11 items-center gap-1 text-sm text-text-muted hover:text-text"
                  >
                    {c.viewAll} <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
                {data.recentTransactions.length === 0 ? (
                  <p className="px-5 py-8 text-center text-sm text-text-muted">
                    {f.dashboard.noTransactions}
                  </p>
                ) : (
                  <div>
                    {data.recentTransactions.map((tx) => (
                      <DashboardTxRow key={tx.id} tx={tx} />
                    ))}
                  </div>
                )}
              </section>
              <MonthlyTrend data={data.monthlyTrend} />
              {data.insight && period === "this-month" && (
                <InsightBanner insight={data.insight} f={f} />
              )}
            </div>
            <aside className="pt-dashboard-aside flex flex-col gap-4 min-w-0">
              <KpiCard
                label={f.dashboard.availableCapital}
                amount={data.availableCapitalCop}
                currency={secondaryCurrency}
                secondary={
                  data.availableCapital > 0
                    ? `USD ${data.availableCapital.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                    : undefined
                }
                icon={Banknote}
                tone="info"
                onClick={() => setCapitalDetailOpen(true)}
              />
              {titheEnabled && <TitheCard pending={data.tithePending} f={f} />}
              <ExpensesByCategory data={data.expensesByCategory} />
            </aside>
          </div>
        </div>
      )}

      <CapitalDetailDialog
        open={capitalDetailOpen}
        onOpenChange={setCapitalDetailOpen}
        totalCop={data.availableCapitalCop}
        totalUsd={data.availableCapital}
      />
    </>
  );
}

function InsightBanner({
  insight,
  f,
}: {
  insight: NonNullable<ReturnType<typeof useDashboard>["insight"]>;
  f: ReturnType<typeof useT>["finance"];
}) {
  return (
    <div className="border-l-2 border-border-strong pl-4 py-1">
      <h2 className="text-sm font-medium">{f.dashboard.monthlyInsight}</h2>
      <p className="mt-1 text-sm leading-relaxed text-text-muted">
        {fmt(
          insight.changePercent < 0
            ? f.dashboard.spendingBelow
            : f.dashboard.spendingAbove,
          {
            category: insight.category,
            percent: Math.abs(insight.changePercent).toFixed(0),
          },
        )}
      </p>
    </div>
  );
}

function TitheCard({
  pending,
  f,
}: {
  pending: number;
  f: ReturnType<typeof useT>["finance"];
}) {
  if (pending <= 0) return null;
  return (
    <Link
      to="/finance/tithe"
      className="pt-panel p-5 block hover:border-border-strong"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium">{f.dashboard.titheOfferings}</h2>
        <Heart className="h-4 w-4 text-text-muted" aria-hidden />
      </div>
      <p className="text-xs text-text-muted mt-1">
        {f.dashboard.tithePendingHint}
      </p>
      <p className="font-mono text-xl mt-3">
        <span className="text-sm text-text-muted mr-2">USD</span>
        {pending.toFixed(2)}
      </p>
      <span className="mt-3 flex items-center gap-2 text-sm text-text-muted">
        {f.dashboard.viewCommitments}
        <ArrowRight className="h-4 w-4" />
      </span>
    </Link>
  );
}

function DashboardTxRow({ tx }: { tx: EnrichedTransaction }) {
  const f = useT().finance;
  const isInflow = isInflowTransaction(tx);
  const openFile = useOpenAuthenticatedFile();
  const date = tx.date ? parseISO(tx.date) : null;
  const dateLabel =
    date && !isNaN(date.getTime())
      ? format(date, "dd MMM", { locale: displayLocale })
      : "—";
  const attachmentUrl = tx.attachments?.[0];
  return (
    <div className="pt-dashboard-activity-row">
      <time className="font-mono text-xs text-text-muted" dateTime={tx.date}>
        {dateLabel}
      </time>
      <div className="min-w-0">
        <p className="text-sm font-medium break-words">
          {displayTransactionConcept(tx.concept)}
        </p>
        <div className="flex items-center gap-2 text-xs text-text-muted">
          <span>
            {displayCategoryName(tx.category.name, tx.category.isSystem)}
          </span>
          {attachmentUrl && (
            <button
              type="button"
              className="inline-flex min-h-11 min-w-11 items-center justify-center hover:text-text"
              aria-label={f.transactions.viewInvoice}
              onClick={() => void openFile(attachmentUrl)}
            >
              <Paperclip className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
      <Money
        amount={isInflow ? tx.amount : -tx.amount}
        currency={tx.currency}
        variant="tabular"
        className={`whitespace-nowrap ${isInflow ? "text-rec" : "text-danger-strong"}`}
      />
    </div>
  );
}

function PeriodTabs({
  value,
  onChange,
  options,
}: {
  value: DashboardPeriod;
  onChange: (v: DashboardPeriod) => void;
  options: { value: DashboardPeriod; label: string }[];
}) {
  return (
    <Segmented
      value={value}
      onChange={(id) => onChange(id as DashboardPeriod)}
      options={options.map((tab) => ({ id: tab.value, label: tab.label }))}
    />
  );
}
