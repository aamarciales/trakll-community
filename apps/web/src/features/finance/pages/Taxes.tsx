import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useApi } from "@finance/lib/api";
import {
  Landmark,
  Calculator,
  ShieldCheck,
  ShieldX,
  CalendarDays,
  PiggyBank,
  TrendingUp,
  AlertTriangle,
} from "lucide-react";
import { PageHeader } from "@finance/components/layout/PageHeader";
import { Badge } from "@finance/components/common/Badge";
import {
  calculateTaxObligation,
  calculateSimpleTax,
  calculateProvision,
  getPaymentCalendar,
  getUVT,
  type SimpleTaxResult,
} from "@finance/lib/tax-co";
import { useT, fmt } from "../../../lib/i18n";
import { financeKeys } from "@finance/lib/query-keys";

const CURRENT_YEAR = new Date().getFullYear();

function formatCop(amount: number): string {
  return `$${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(amount)}`;
}

function formatCopFull(amount: number): string {
  return `$${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(amount)} COP`;
}

export default function TaxesPage() {
  const t = useT();
  const f = t.finance;
  const c = f.common;
  const api = useApi();

  const { data: transactionsData, isLoading } = useQuery({
    queryKey: financeKeys.transactions,
    queryFn: () => api.get<any[]>("/transactions"),
  });

  const transactions = transactionsData ?? [];

  const yearStart = `${CURRENT_YEAR}-01-01`;
  const yearEnd = `${CURRENT_YEAR}-12-31`;

  const annualIncomeCop = useMemo(() => {
    if (!transactions) return 0;
    return transactions
      .filter(
        (tx) =>
          tx.type === "income" && tx.date >= yearStart && tx.date <= yearEnd,
      )
      .reduce((sum, tx) => sum + (tx.amountInSecondary || 0), 0);
  }, [transactions, yearStart, yearEnd]);

  const uvt = getUVT(CURRENT_YEAR);
  const obligation = calculateTaxObligation(annualIncomeCop, CURRENT_YEAR);
  const simpleTax = calculateSimpleTax(annualIncomeCop, CURRENT_YEAR);
  const provision = calculateProvision(annualIncomeCop);
  const calendar = getPaymentCalendar(CURRENT_YEAR);

  const loading = isLoading;

  return (
    <>
      <PageHeader
        title={
          <>
            {f.taxes.title} ·{" "}
            <em className="font-serif italic">{f.taxes.titleColombia}</em>
          </>
        }
        subtitle={f.taxes.subtitle}
      />

      {loading ? (
        <div className="py-10 text-center text-text-muted">{c.loading}</div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <InfoCard
              icon={Landmark}
              iconTone="brand"
              title={`UVT ${CURRENT_YEAR}`}
              value={formatCop(uvt)}
              subtitle={f.taxes.taxValueUnit}
            />
            <InfoCard
              icon={TrendingUp}
              iconTone="brand"
              title={fmt(f.taxes.grossIncome, { year: CURRENT_YEAR })}
              value={formatCopFull(annualIncomeCop)}
              subtitle={fmt(f.taxes.incomeTransactionsYear, {
                uvt: (annualIncomeCop / uvt).toFixed(1),
              })}
            />
            <ObligationCard
              obligation={obligation}
              income={annualIncomeCop}
              f={f}
            />
          </div>

          <SimpleTaxSection
            result={simpleTax}
            income={annualIncomeCop}
            uvt={uvt}
            f={f}
          />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="pt-panel p-5">
              <div className="mb-4 flex items-center gap-2">
                <PiggyBank className="h-4 w-4 text-gold" strokeWidth={1.8} />
                <h3 className="text-[13px] font-medium">
                  {f.taxes.suggestedProvision}
                </h3>
              </div>
              <p className="mb-3 text-[12px] text-text-muted">
                {f.taxes.provisionHint}
              </p>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-text-muted">
                    {f.taxes.annualProvision}
                  </span>
                  <span className="font-mono font-medium">
                    {formatCopFull(provision)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-text-muted">
                    {f.taxes.monthlyProvision}
                  </span>
                  <span className="font-mono font-medium">
                    {formatCopFull(Math.round(provision / 12))}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-text-muted">
                    {f.taxes.bimonthlyProvision}
                  </span>
                  <span className="font-mono font-medium">
                    {formatCopFull(Math.round(provision / 6))}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-panel p-5">
              <div className="mb-4 flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-info" strokeWidth={1.8} />
                <h3 className="text-[13px] font-medium">
                  {fmt(f.taxes.bimonthlyCalendarYear, { year: CURRENT_YEAR })}
                </h3>
              </div>
              <div className="space-y-2">
                {calendar.map((period, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between rounded-md bg-surface-2/40 px-3 py-2 text-[13px]"
                  >
                    <span className="font-medium">{period.label}</span>
                    <span className="text-text-muted">{period.months}</span>
                    <span className="text-text-muted">
                      {fmt(f.taxes.due, { month: period.dueMonth })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-panel p-5">
            <div className="mb-3 flex items-center gap-2">
              <Calculator
                className="h-4 w-4 text-text-muted"
                strokeWidth={1.8}
              />
              <h3 className="text-[13px] font-medium">
                {f.taxes.dianThresholds}
              </h3>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <ThresholdCard
                label={f.taxes.filingRequired}
                uvt={1400}
                cop={obligation.declareThresholdCop}
                exceeded={obligation.mustDeclare}
                f={f}
              />
              <ThresholdCard
                label={f.taxes.invoicingRequired}
                uvt={3500}
                cop={obligation.invoiceThresholdCop}
                exceeded={obligation.mustInvoice}
                f={f}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function InfoCard({
  icon: Icon,
  iconTone,
  title,
  value,
  subtitle,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  iconTone: "brand" | "warm" | "gold" | "danger" | "info";
  title: string;
  value: string;
  subtitle: string;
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
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[12px] text-text-muted">{title}</span>
        <Icon className={toneClass[iconTone]} strokeWidth={1.8} />
      </div>
      <div className="font-mono text-[20px] font-medium">{value}</div>
      <div className="mt-1 text-[11px] text-text-muted">{subtitle}</div>
    </div>
  );
}

function ObligationCard({
  obligation,
  income,
  f,
}: {
  obligation: ReturnType<typeof calculateTaxObligation>;
  income: number;
  f: ReturnType<typeof useT>["finance"];
}) {
  if (income === 0) {
    return (
      <div className="pt-panel p-5">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[12px] text-text-muted">
            {f.taxes.taxObligation}
          </span>
          <AlertTriangle
            className="h-4 w-4 text-text-muted"
            strokeWidth={1.8}
          />
        </div>
        <div className="text-[14px] font-medium text-text-muted">
          {f.taxes.noIncomeRecorded}
        </div>
        <div className="mt-1 text-[11px] text-text-muted">
          {f.taxes.recordIncomeHint}
        </div>
      </div>
    );
  }

  const none = !obligation.mustDeclare && !obligation.mustInvoice;

  return (
    <div className="pt-panel p-5">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[12px] text-text-muted">
          {f.taxes.taxObligation}
        </span>
        {none ? (
          <ShieldCheck className="h-4 w-4 text-brand" strokeWidth={1.8} />
        ) : (
          <ShieldX className="h-4 w-4 text-warm" strokeWidth={1.8} />
        )}
      </div>
      <div className="space-y-1.5">
        <ObligationRow
          label={f.taxes.fileIncomeTax}
          active={obligation.mustDeclare}
          f={f}
        />
        <ObligationRow
          label={f.taxes.invoice}
          active={obligation.mustInvoice}
          f={f}
        />
      </div>
      {none && (
        <div className="mt-2 text-[11px] text-brand">
          {f.taxes.belowThresholds}
        </div>
      )}
    </div>
  );
}

function ObligationRow({
  label,
  active,
  f,
}: {
  label: string;
  active: boolean;
  f: ReturnType<typeof useT>["finance"];
}) {
  return (
    <div className="flex items-center gap-2 text-[13px]">
      <Badge tone={active ? "warm" : "green"}>
        {active ? f.common.required : f.taxes.filingNotRequired}
      </Badge>
      <span className="text-text-muted">{label}</span>
    </div>
  );
}

function SimpleTaxSection({
  result,
  income,
  uvt,
  f,
}: {
  result: SimpleTaxResult;
  income: number;
  uvt: number;
  f: ReturnType<typeof useT>["finance"];
}) {
  if (income === 0) {
    return null;
  }

  const incomeUvt = income / uvt;
  const maxBracketUvt = 5000;

  return (
    <div className="pt-panel p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-brand" strokeWidth={1.8} />
          <h3 className="text-[13px] font-medium">{f.taxes.simpleRegime}</h3>
        </div>
        <div className="text-right">
          <div className="text-[11px] text-text-muted">
            {f.taxes.estimatedTax}
          </div>
          <div className="font-mono text-[16px] font-medium">
            {formatCopFull(result.totalTaxCop)}
          </div>
        </div>
      </div>

      <div className="mb-4 rounded-md bg-surface-2/40 px-3 py-2">
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-text-muted">{f.taxes.effectiveRate}</span>
          <span className="font-mono font-medium">
            {(result.effectiveRate * 100).toFixed(2)}%
          </span>
        </div>
        <div className="mt-1 flex items-center justify-between text-[12px]">
          <span className="text-text-muted">{f.taxes.incomeInUvt}</span>
          <span className="font-mono">{incomeUvt.toFixed(1)} UVT</span>
        </div>
      </div>

      <div className="space-y-3">
        {result.taxByBracket.map((bracket, i) => {
          const widthPct = Math.min(
            100,
            (bracket.taxableUvt / maxBracketUvt) * 100,
          );
          const bracketColors = [
            "var(--brand)",
            "var(--brand)",
            "var(--warm)",
            "var(--danger)",
          ];
          const color = bracketColors[i] ?? "var(--warm)";

          return (
            <div key={i}>
              <div className="mb-1 flex items-center justify-between text-[12px]">
                <span className="text-text-muted">
                  {bracket.from.toLocaleString()} –{" "}
                  {bracket.to === Infinity ? "∞" : bracket.to.toLocaleString()}{" "}
                  UVT
                  <span className="ml-1.5 text-text-faint">
                    ({(bracket.rate * 100).toFixed(1)}%)
                  </span>
                </span>
                <span className="font-mono">{formatCop(bracket.taxCop)}</span>
              </div>
              <div className="h-2 rounded-full bg-surface-2">
                <div
                  className="h-2 rounded-full transition-all"
                  style={{
                    width: `${Math.max(widthPct, 2)}%`,
                    backgroundColor: color,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ThresholdCard({
  label,
  uvt,
  cop,
  exceeded,
  f,
}: {
  label: string;
  uvt: number;
  cop: number;
  exceeded: boolean;
  f: ReturnType<typeof useT>["finance"];
}) {
  return (
    <div className="rounded-md bg-surface-2/40 px-4 py-3">
      <div className="mb-1 flex items-center gap-2">
        <Badge tone={exceeded ? "danger" : "green"}>
          {exceeded ? f.taxes.exceedsThreshold : f.taxes.belowThreshold}
        </Badge>
      </div>
      <div className="text-[13px] font-medium">{label}</div>
      <div className="mt-1 space-y-0.5 text-[12px] text-text-muted">
        <div>
          {fmt(f.taxes.thresholdLabel, {
            uvt: uvt.toLocaleString(),
            cop: formatCopFull(cop),
          })}
        </div>
      </div>
    </div>
  );
}
