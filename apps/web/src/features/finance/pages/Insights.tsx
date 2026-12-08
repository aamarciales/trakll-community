import { format } from "date-fns";
import { displayLocale } from "../lib/locale";
import {
  Repeat,
  ShoppingBag,
  Bug,
  TrendingUp,
  AlertTriangle,
} from "lucide-react";
import { PageHeader } from "@finance/components/layout/PageHeader";
import { Badge } from "@finance/components/common/Badge";
import { useInsights } from "@finance/hooks/useInsights";
import { useT, fmt } from "../../../lib/i18n";

function formatCop(amount: number): string {
  return `$${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(amount)}`;
}

export default function InsightsPage() {
  const t = useT();
  const f = t.finance;
  const c = f.common;
  const data = useInsights();

  if (data.loading) {
    return (
      <>
        <PageHeader
          title={f.insights.title}
          subtitle={f.insights.subtitleExtended}
        />
        <div className="py-10 text-center text-text-muted">{c.loading}</div>
      </>
    );
  }

  const now = new Date();
  const monthLabel = format(now, "MMMM yyyy", { locale: displayLocale });

  return (
    <>
      <PageHeader
        title={f.insights.title}
        subtitle={`${f.insights.subtitleExtended} · ${monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1)}`}
      />

      <div className="space-y-6">
        <Section
          icon={<Repeat className="h-4 w-4" />}
          iconTone="info"
          title={f.insights.subscriptions}
          subtitle={f.insights.subscriptionsSubtitle}
        >
          {data.subscriptions.length === 0 ? (
            <EmptyMessage message={f.insights.noRecurringSubscriptions} />
          ) : (
            <>
              <div className="space-y-2">
                {data.subscriptions.map((sub) => (
                  <div
                    key={sub.name}
                    className="flex items-center justify-between rounded-md bg-surface-2/40 px-4 py-3 text-[13px]"
                  >
                    <div className="flex items-center gap-3">
                      <Badge tone={sub.isActive ? "green" : "gray"}>
                        {sub.isActive ? c.active : c.inactive}
                      </Badge>
                      <span className="font-medium">{sub.name}</span>
                    </div>
                    <div className="flex items-center gap-4 text-right">
                      <span className="text-text-muted">
                        {formatCop(sub.monthlyCost)}/mo
                      </span>
                      <span className="font-mono font-medium">
                        {formatCop(sub.annualCost)}/yr
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              {data.totalSubscriptionsAnnual > 0 && (
                <div className="mt-3 rounded-md bg-surface-2/60 px-4 py-3">
                  <span className="text-[12px] text-text-muted">
                    {f.insights.totalAnnualSubscriptions}{" "}
                  </span>
                  <span className="font-mono text-[14px] font-medium">
                    {formatCop(data.totalSubscriptionsAnnual)}
                  </span>
                </div>
              )}
            </>
          )}
        </Section>

        <Section
          icon={<ShoppingBag className="h-4 w-4" />}
          iconTone="brand"
          title={f.insights.topItems}
          subtitle={f.insights.topItemsSubtitle}
        >
          {data.topItems.length === 0 ? (
            <EmptyMessage message={f.insights.noInvoiceItems} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="text-[11px] uppercase tracking-[0.06em] text-text-faint">
                    <th className="pb-2 font-medium">#</th>
                    <th className="pb-2 font-medium">{f.insights.item}</th>
                    <th className="pb-2 text-right font-medium">
                      {f.insights.times}
                    </th>
                    <th className="pb-2 text-right font-medium">{c.total}</th>
                    <th className="pb-2 text-right font-medium">
                      {f.insights.avgPrice}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.topItems.map((item, i) => (
                    <tr key={item.name} className="border-t border-border/30">
                      <td className="py-2 text-text-faint">{i + 1}</td>
                      <td className="py-2 font-medium">{item.name}</td>
                      <td className="py-2 text-right font-mono">
                        {item.count}
                      </td>
                      <td className="py-2 text-right font-mono">
                        {formatCop(item.totalSpent)}
                      </td>
                      <td className="py-2 text-right font-mono text-text-muted">
                        {formatCop(item.avgPrice)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>

        <Section
          icon={<Bug className="h-4 w-4" />}
          iconTone="warm"
          title={f.insights.antExpenses}
          subtitle={f.insights.antExpensesSubtitle}
        >
          {data.antExpenses.length === 0 ? (
            <EmptyMessage message={f.insights.noAntExpenses} />
          ) : (
            <>
              <div className="space-y-2">
                {data.antExpenses.map((exp) => (
                  <div
                    key={exp.category}
                    className="flex items-center justify-between rounded-md bg-surface-2/40 px-4 py-3 text-[13px]"
                  >
                    <div>
                      <span className="font-medium">{exp.category}</span>
                      <span className="ml-2 text-text-muted">
                        {fmt(f.insights.timesThisMonth, {
                          count: exp.countThisMonth,
                        })}
                      </span>
                    </div>
                    <div className="text-right">
                      <div className="font-mono font-medium">
                        {formatCop(exp.totalThisMonth)}
                      </div>
                      <div className="text-[11px] text-text-muted">
                        {formatCop(exp.annualProjection)}/yr
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {data.totalAntAnnual > 0 && (
                <div className="mt-3 rounded-md border border-warm/20 bg-warm/5 px-4 py-3">
                  <div className="flex items-center gap-2 text-[12px]">
                    <AlertTriangle className="h-4 w-4 text-warm" />
                    <span className="text-text-muted">
                      {fmt(f.insights.antAnnualWarning, {
                        amount: formatCop(data.totalAntAnnual),
                      })}
                    </span>
                  </div>
                </div>
              )}
            </>
          )}
        </Section>

        <Section
          icon={<TrendingUp className="h-4 w-4" />}
          iconTone="gold"
          title={f.insights.categoryGrowth}
          subtitle={f.insights.categoryGrowthSubtitle}
        >
          {data.categoryGrowth.length === 0 ? (
            <EmptyMessage message={f.insights.noComparisonData} />
          ) : (
            <div className="space-y-2">
              {data.categoryGrowth.map((cat) => {
                const isHigh = cat.changePct > 30;
                return (
                  <div
                    key={cat.name}
                    className="flex items-center justify-between rounded-md bg-surface-2/40 px-4 py-3 text-[13px]"
                  >
                    <div className="flex items-center gap-3">
                      {isHigh && (
                        <AlertTriangle className="h-4 w-4 text-danger-strong" />
                      )}
                      <span className="font-medium">{cat.name}</span>
                    </div>
                    <div className="flex items-center gap-3 text-right">
                      <span className="text-text-muted">
                        {formatCop(cat.lastMonth)}
                      </span>
                      <span className="text-text-faint">→</span>
                      <span className="font-mono">
                        {formatCop(cat.thisMonth)}
                      </span>
                      <Badge tone={cat.changePct > 0 ? "danger" : "green"}>
                        {cat.changePct > 0 ? "+" : ""}
                        {cat.changePct.toFixed(0)}%
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Section>
      </div>
    </>
  );
}

function Section({
  icon,
  iconTone,
  title,
  subtitle,
  children,
}: {
  icon: React.ReactNode;
  iconTone: "brand" | "warm" | "gold" | "danger" | "info";
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const toneClass: Record<string, string> = {
    brand: "text-brand",
    warm: "text-warm",
    gold: "text-gold",
    danger: "text-danger-strong",
    info: "text-info",
  };

  return (
    <div className="pt-panel p-5">
      <div className="mb-4 flex items-center gap-2">
        <span className={toneClass[iconTone]}>{icon}</span>
        <div>
          <h3 className="text-[14px] font-medium">{title}</h3>
          <div className="text-[11.5px] text-text-muted">{subtitle}</div>
        </div>
      </div>
      {children}
    </div>
  );
}

function EmptyMessage({ message }: { message: string }) {
  return (
    <div className="py-6 text-center text-[13px] text-text-muted">
      {message}
    </div>
  );
}
