import { format, parseISO } from "date-fns";
import { displayLocale } from "../../lib/locale";
import { Check, ChevronRight, Trash2 } from "lucide-react";
import { titheCents } from "@timeflow/shared";
import { Checkbox } from "@finance/components/ui/checkbox";
import { Button } from "@finance/components/ui/button";
import type { EnrichedTitheCommitment } from "@finance/hooks/useTitheCommitments";
import { useT, fmt } from "../../../../lib/i18n";

export function TitheCommitmentTable({
  commitments,
  selectedIds,
  onToggle,
  onDelete,
  paid = false,
}: {
  paid?: boolean;
  commitments: EnrichedTitheCommitment[];
  selectedIds: Set<number>;
  onToggle: (id: number) => void;
  onDelete: (cm: EnrichedTitheCommitment) => void;
}) {
  const t = useT().finance.tithe;
  const months = [...new Set(commitments.map((cm) => cm.date.slice(0, 7)))]
    .sort()
    .reverse();
  const remaining = (cm: EnrichedTitheCommitment) =>
    paid
      ? titheCents(cm.totalAmount)
      : Math.max(0, titheCents(cm.totalAmount) - titheCents(cm.amountPaidUsd));
  return (
    <section
      aria-label={paid ? t.paidCommitments : t.pendingCommitments}
      className="tithe-panel"
    >
      {months.map((month, index) => {
        const rows = commitments.filter((cm) => cm.date.startsWith(month));
        const sum = rows.reduce((s, cm) => s + remaining(cm), 0);
        return (
          <details className="tithe-month" key={month} open={index < 2}>
            <summary>
              <ChevronRight className="tithe-chevron h-4 w-4 text-text-muted" />
              <span className="capitalize text-sm font-semibold">
                {format(parseISO(`${month}-01`), "MMMM yyyy", {
                  locale: displayLocale,
                })}
              </span>
              <span className="text-xs text-text-muted tabular-nums">
                {rows.length}
              </span>
              <span className="ml-auto font-mono text-xs text-text-muted whitespace-nowrap">
                USD {(sum / 100).toFixed(2)}
              </span>
            </summary>
            <ul>
              {rows.map((cm) => (
                <li
                  key={cm.id}
                  className={`tithe-row ${!paid && selectedIds.has(cm.id!) ? "is-selected" : ""}`}
                >
                  {paid ? (
                    <Check
                      className="mx-auto h-4 w-4 text-rec"
                      aria-label={t.paid}
                    />
                  ) : (
                    <label className="flex min-h-11 items-center justify-center cursor-pointer">
                      <Checkbox
                        aria-label={`${t.selectCommitment}: ${cm.incomeConcept} ${cm.date}`}
                        checked={selectedIds.has(cm.id!)}
                        onCheckedChange={() => onToggle(cm.id!)}
                      />
                    </label>
                  )}
                  <div className="min-w-0 py-1">
                    <p className="text-sm font-medium break-words">
                      {cm.incomeConcept || t.historicalCommitment}
                    </p>
                    <p className="text-xs text-text-muted mt-0.5">
                      {format(parseISO(cm.date), "dd MMM", {
                        locale: displayLocale,
                      })}
                      {cm.status === "partial" && (
                        <span className="ml-2 text-gold">
                          {fmt(t.partialProgress, {
                            amount: cm.amountPaidUsd.toFixed(2),
                            total: cm.totalAmount.toFixed(2),
                          })}
                        </span>
                      )}
                    </p>
                  </div>
                  <p className="font-mono text-right text-sm whitespace-nowrap pr-1">
                    <span className="text-xs text-text-muted mr-1">USD</span>
                    {(remaining(cm) / 100).toFixed(2)}
                  </p>
                  <div>
                    {cm.amountPaidUsd === 0 && !paid && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="tithe-delete min-h-11 min-w-11 text-text-faint hover:text-danger-strong"
                        aria-label={`${t.deleteCommitment}: ${cm.incomeConcept} ${cm.date}`}
                        onClick={() => onDelete(cm)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </details>
        );
      })}
      {!commitments.length && (
        <div className="px-6 py-10 text-center">
          <Check className="h-6 w-6 mx-auto mb-3 text-rec" />
          <p className="text-sm font-medium">
            {paid ? t.noPaidYet : t.allCovered}
          </p>
          <p className="mt-1 text-xs text-text-muted">
            {paid ? t.historyHint : t.noPending}
          </p>
        </div>
      )}
    </section>
  );
}
