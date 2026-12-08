import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@finance/components/ui/dialog";
import { Button } from "@finance/components/ui/button";
import { Input } from "@finance/components/ui/input";
import { Label } from "@finance/components/ui/label";
import type { Currency } from "@finance/types/domain";
import type {
  EnrichedTitheCommitment,
  RegisterPaymentData,
} from "@finance/hooks/useTitheCommitments";
import { getEquivalentAmounts } from "@finance/lib/currency";
import { FinanceCurrencySelect } from "@finance/components/settings/FinanceCurrencySelect";
import { titheCents, type FinanceCurrencyCode } from "@timeflow/shared";
import { useT, fmt } from "../../../../lib/i18n";

interface TithePaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  commitments: EnrichedTitheCommitment[];
  trm: number;
  secondaryCurrency: Currency;
  destination: string;
  onSubmit: (data: RegisterPaymentData) => Promise<void>;
  isPending?: boolean;
}

export function TithePaymentDialog({
  open,
  onOpenChange,
  commitments,
  trm,
  secondaryCurrency,
  destination,
  onSubmit,
  isPending,
}: TithePaymentDialogProps) {
  const f = useT().finance;
  const c = f.common;
  const t = f.tithe;
  const totalUsd = useMemo(
    () =>
      commitments.reduce((s, c) => s + (c.totalAmount - c.amountPaidUsd), 0),
    [commitments],
  );
  const suggestedCop = getEquivalentAmounts(
    totalUsd,
    "USD",
    secondaryCurrency,
    { trm, eurToUsd: 1.05 },
  ).amountInSecondary;

  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [currency, setCurrency] = useState<Currency>(secondaryCurrency);
  const [amount, setAmount] = useState("");
  const [paidTo, setPaidTo] = useState(destination);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!open) return;
    setDate(format(new Date(), "yyyy-MM-dd"));
    setCurrency(secondaryCurrency);
    setAmount(String(suggestedCop));
    setPaidTo(destination);
    setNotes("");
  }, [open, suggestedCop, destination, secondaryCurrency]);

  const amountNum = Number(amount) || 0;
  const { amountInBase } = getEquivalentAmounts(
    amountNum,
    currency,
    secondaryCurrency,
    { trm, eurToUsd: 1.05 },
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (amountNum <= 0) return;
    try {
      await onSubmit({
        date,
        amountCents: titheCents(amountNum),
        currency,
        trm,
        destination: paidTo,
        notes: notes || undefined,
      });
      onOpenChange(false);
    } catch {
      // The caller displays the error; keep the form open for correction.
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!isPending) onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold tracking-[-0.02em]">
            {t.recordPaymentTitle}
          </DialogTitle>
          <DialogDescription>{t.registerPaymentHint}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="grid gap-4 py-1">
          <p className="text-[13px] text-text-muted">
            {fmt(t.registerThenDistribute, { amount: totalUsd.toFixed(2) })}
          </p>

          <div className="grid gap-1.5">
            <Label htmlFor="tithe-payment-date">{c.date}</Label>
            <Input
              id="tithe-payment-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-[1fr_auto] gap-2">
            <div className="grid gap-1.5">
              <Label htmlFor="tithe-payment-amount">{t.amountGiven}</Label>
              <Input
                id="tithe-payment-amount"
                type="number"
                step="0.01"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="font-mono"
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label>{c.currency}</Label>
              <FinanceCurrencySelect
                value={currency as FinanceCurrencyCode}
                triggerClassName="w-[120px]"
                onValueChange={(v) => setCurrency(v as Currency)}
              />
            </div>
          </div>

          {amountNum > 0 && (
            <p className="text-[12px] text-text-muted">
              {fmt(t.paymentEquivalent, {
                amount: amountInBase.toFixed(2),
                rate: trm.toLocaleString("en-US"),
              })}
            </p>
          )}

          <div className="grid gap-1.5">
            <Label htmlFor="tithe-payment-destination">{t.givenTo}</Label>
            <Input
              id="tithe-payment-destination"
              value={paidTo}
              onChange={(e) => setPaidTo(e.target.value)}
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="tithe-payment-notes">
              {f.transactions.form.notes} {c.optional}
            </Label>
            <Input
              id="tithe-payment-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {c.cancel}
            </Button>
            <Button type="submit" disabled={isPending || amountNum <= 0}>
              {isPending ? c.saving : t.recordPaymentTitle}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
