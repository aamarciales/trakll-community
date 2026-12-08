import { CheckCircle2, ArrowUpRight } from "lucide-react";
import type { TitheFunding } from "@timeflow/shared";
import { Button } from "@finance/components/ui/button";
import { useT } from "../../../../lib/i18n";

export function TitheUnlinkedSection({
  sources,
  onDistribute,
}: {
  sources: TitheFunding[];
  onDistribute: (id: number) => void;
}) {
  const t = useT().finance.tithe;
  const available = sources.filter((s) => s.availableCents > 0);
  return (
    <section className="tithe-panel p-5" id="tithe-unlinked">
      <div className="flex justify-between items-center gap-2">
        <h2 className="text-base font-semibold">{t.paymentsToLink}</h2>
        {available.length > 0 && (
          <span className="rounded-full bg-brand-soft text-brand px-2 py-0.5 text-xs font-medium tabular-nums">
            {available.length}
          </span>
        )}
      </div>
      {!available.length ? (
        <div className="flex gap-2 mt-4 items-start text-text-muted">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-rec" />
          <p className="text-sm">{t.noAvailablePayments}</p>
        </div>
      ) : (
        <>
          <p className="mt-1 mb-4 text-xs text-text-muted">
            {t.availablePaymentsHint}
          </p>
          <div className="divide-y divide-border">
            {available.map((s) => (
              <div key={s.transactionId} className="py-4 first:pt-0 last:pb-0">
                <p className="text-sm font-medium leading-snug break-words">
                  {s.concept}
                </p>
                <p className="text-xs text-text-muted mt-1">{s.date}</p>
                <p className="font-mono text-base mt-3">
                  {s.currency}{" "}
                  {(s.amountCents / 100).toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </p>
                <Button
                  className="mt-3 w-full min-h-11"
                  onClick={() => onDistribute(s.transactionId)}
                >
                  {t.distributePayment}
                  <ArrowUpRight className="h-4 w-4 ml-2" />
                </Button>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
