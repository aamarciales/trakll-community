import { useT, fmt } from "../../../../lib/i18n";

export function TitheSummarySection({
  totalPendingWithDebt,
  pendingCount,
  totalPaid,
  trm,
}: {
  totalPendingWithDebt: number;
  pendingCount: number;
  totalPaid: number;
  trm: number;
}) {
  const ft = useT().finance.tithe;
  const money = (n: number) =>
    n.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  return (
    <section
      aria-label={ft.summary}
      className="tithe-panel tithe-summary flex flex-wrap items-center"
    >
      <div className="flex-1 min-w-[200px] px-6 py-5">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-sm font-medium">{ft.totalPending}</span>
          <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs text-brand tabular-nums">
            {fmt(ft.pendingCount, { count: pendingCount })}
          </span>
        </div>
        <p className="font-mono text-[30px] leading-tight tracking-tight">
          <span className="text-base text-text-muted mr-2">USD</span>
          {money(totalPendingWithDebt)}
        </p>
      </div>
      <div className="flex-1 min-w-[200px] border-l border-border px-6 py-5">
        <p className="text-sm text-text-muted mb-2">{ft.totalGiven}</p>
        <p className="font-mono text-xl">
          <span className="text-sm text-text-muted mr-2">USD</span>
          {money(totalPaid)}
        </p>
        <p className="mt-2 text-xs text-text-muted">
          {ft.fxRateToday}: <span className="font-mono">{money(trm)}</span>
        </p>
      </div>
    </section>
  );
}
