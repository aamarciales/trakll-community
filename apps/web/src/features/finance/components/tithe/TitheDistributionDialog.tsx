import { useState } from "react";
import {
  titheCents,
  type TitheFunding,
  type SettleTitheInput,
} from "@timeflow/shared";
import type { EnrichedTitheCommitment } from "@finance/hooks/useTitheCommitments";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@finance/components/ui/dialog";
import { Button } from "@finance/components/ui/button";
import { Checkbox } from "@finance/components/ui/checkbox";
import { useT, fmt } from "../../../../lib/i18n";

export function TitheDistributionDialog({
  source,
  commitments,
  initialSelectedIds,
  pending,
  onClose,
  onSubmit,
}: {
  source: TitheFunding;
  commitments: EnrichedTitheCommitment[];
  initialSelectedIds: Set<number>;
  pending: boolean;
  onClose: () => void;
  onSubmit: (data: SettleTitheInput) => Promise<void>;
}) {
  const { tithe: t, common: c } = useT().finance;
  const [selectedIds, setSelectedIds] = useState(
    () => new Set(initialSelectedIds),
  );
  const [error, setError] = useState<string | null>(null);
  const available = commitments.filter((cm) => cm.status !== "paid");
  const selections = available
    .filter((cm) => selectedIds.has(cm.id!))
    .map((cm) => ({
      commitmentId: cm.id!,
      expectedRemainingUsdCents: Math.max(
        0,
        titheCents(cm.totalAmount) - titheCents(cm.amountPaidUsd),
      ),
    }));
  const total = selections.reduce(
    (sum, cm) => sum + cm.expectedRemainingUsdCents,
    0,
  );
  const invalid =
    selections.some((cm) => cm.expectedRemainingUsdCents <= 0) ||
    (source.currency === "USD" && total !== source.amountCents);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <DialogContent className="sm:max-w-2xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t.distributePayment}</DialogTitle>
          <DialogDescription>{t.distributeHint}</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!total || invalid) return;
            setError(null);
            try {
              await onSubmit({
                transactionId: source.transactionId,
                expectedAmountCents: source.amountCents,
                expectedCurrency: source.currency,
                commitments: selections,
              });
              onClose();
            } catch (e) {
              setError(e instanceof Error ? e.message : t.distributionError);
            }
          }}
        >
          <div className="rounded-[var(--radius-btn)] bg-surface-2 p-3 text-sm">
            <p>
              {source.date} · {source.concept}
            </p>
            <p className="font-mono mt-1">
              {t.amountGiven}: {source.currency}{" "}
              {(source.amountCents / 100).toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </p>
          </div>
          <div className="divide-y divide-border">
            {available.map((cm) => (
              <label
                key={cm.id}
                className="flex gap-3 py-3 min-h-11 items-center cursor-pointer"
              >
                <Checkbox
                  disabled={pending}
                  checked={selectedIds.has(cm.id!)}
                  onCheckedChange={() =>
                    setSelectedIds((prev) => {
                      const next = new Set(prev);
                      if (next.has(cm.id!)) next.delete(cm.id!);
                      else next.add(cm.id!);
                      return next;
                    })
                  }
                  aria-label={`${t.selectCommitment}: ${cm.incomeConcept} ${cm.date}`}
                />
                <span className="flex-1 text-sm">
                  <span className="block">
                    {cm.incomeConcept || t.historicalCommitment}
                  </span>
                  <span className="text-xs text-text-muted">{cm.date}</span>
                </span>
                <span className="font-mono text-sm">
                  USD{" "}
                  {(
                    (titheCents(cm.totalAmount) -
                      titheCents(cm.amountPaidUsd)) /
                    100
                  ).toFixed(2)}
                </span>
              </label>
            ))}
          </div>
          {!available.length && (
            <p className="text-sm text-text-muted">{t.noPending}</p>
          )}
          <div
            className="rounded-[var(--radius-btn)] bg-surface-2 p-3 text-sm"
            aria-live="polite"
          >
            <p className="font-mono">
              {t.selectedTotal}: USD {(total / 100).toFixed(2)}
            </p>
            {total > 0 && (
              <p className="font-mono mt-1">
                {t.settlementRate}:{" "}
                {(source.amountCents / total).toLocaleString(undefined, {
                  maximumFractionDigits: 4,
                })}{" "}
                {source.currency}/USD
              </p>
            )}
            <p className="mt-2 text-text-muted">{t.settlementHint}</p>
          </div>
          {invalid && total > 0 && (
            <p role="alert" className="text-sm text-danger-strong">
              {t.settlementCurrencyError}
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-danger-strong">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              type="button"
              disabled={pending}
              onClick={onClose}
            >
              {c.cancel}
            </Button>
            <Button type="submit" disabled={pending || invalid || !total}>
              {pending
                ? c.saving
                : fmt(t.saveDistribution, { count: selections.length })}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
