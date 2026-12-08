import { useState } from "react";
import { TithePaymentDetailDialog } from "./TithePaymentDetailDialog";
import { format, parseISO } from "date-fns";
import { ChevronRight, Trash2 } from "lucide-react";
import { displayLocale } from "../../lib/locale";
import type { TithePaymentRecord } from "@finance/hooks/useTitheCommitments";
import { useT, fmt } from "../../../../lib/i18n";

export function TithePaymentHistory({
  payments,
  deletePending,
  onDeletePayment,
}: {
  payments: TithePaymentRecord[];
  deletePending: boolean;
  onDeletePayment: (id: number) => void;
}) {
  const ft = useT().finance.tithe;
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const months = [...new Set(payments.map((p) => p.date.slice(0, 7)))]
    .sort()
    .reverse();
  const selected = payments.find((p) => p.id === selectedId);
  function description(p: TithePaymentRecord) {
    return (
      p.transactionConcept ||
      (["Existing transaction", "Transacción existente"].includes(p.paidTo)
        ? ft.paymentWithoutDescription
        : p.paidTo)
    );
  }
  return (
    <>
      <section
        className="tithe-panel tithe-history"
        aria-label={ft.paymentHistory}
      >
        {months.map((month, index) => {
          const rows = payments.filter((p) => p.date.startsWith(month));
          return (
            <details className="tithe-month" key={month} open={index === 0}>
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
                <span className="ml-auto text-xs text-text-muted font-mono">
                  USD{" "}
                  {(
                    rows.reduce(
                      (s, p) => s + Math.round(p.amountUsd * 100),
                      0,
                    ) / 100
                  ).toFixed(2)}
                </span>
              </summary>
              <ul>
                {rows.map((p) => (
                  <li key={p.id} className="tithe-payment-row">
                    <button
                      type="button"
                      className="tithe-payment-open hover:text-brand"
                      onClick={() => setSelectedId(p.id)}
                      aria-label={fmt(ft.viewPaymentDetail, {
                        description: description(p),
                      })}
                    >
                      <span className="min-w-0">
                        <span className="block text-sm font-medium break-words">
                          {description(p)}
                        </span>
                        <span className="block text-xs text-text-muted mt-1">
                          {format(parseISO(p.date), "dd MMM", {
                            locale: displayLocale,
                          })}{" "}
                          ·{" "}
                          {fmt(ft.fundedCommitmentCount, {
                            count: new Set(
                              p.allocations.map((a) => a.commitmentId),
                            ).size,
                          })}
                        </span>
                      </span>
                      <span className="text-right font-mono whitespace-nowrap">
                        <span className="block text-sm">
                          USD {p.amountUsd.toFixed(2)}
                        </span>
                        {p.amountCop != null && (
                          <span className="block mt-1 text-[11px] text-text-muted">
                            COP{" "}
                            {p.amountCop.toLocaleString("en-US", {
                              maximumFractionDigits: 2,
                            })}
                          </span>
                        )}
                      </span>
                      <ChevronRight className="h-4 w-4 text-text-muted" />
                    </button>
                    <button
                      type="button"
                      disabled={deletePending}
                      onClick={() => onDeletePayment(p.id)}
                      className="min-h-11 min-w-11 flex items-center justify-center text-text-faint hover:text-danger-strong"
                      aria-label={`${ft.deletePayment}: ${description(p)} ${p.date}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
        {!payments.length && (
          <p className="py-10 px-6 text-center text-sm text-text-muted">
            {ft.noPaidYet}
          </p>
        )}
      </section>
      {selected && (
        <TithePaymentDetailDialog
          key={selected.id}
          paymentId={selected.id}
          title={description(selected)}
          onClose={() => setSelectedId(null)}
        />
      )}
    </>
  );
}
