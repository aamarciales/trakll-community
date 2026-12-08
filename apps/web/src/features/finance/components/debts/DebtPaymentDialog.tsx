import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@finance/components/ui/dialog";
import { Button } from "@finance/components/ui/button";
import { Input } from "@finance/components/ui/input";
import { Label } from "@finance/components/ui/label";
import { Money } from "@finance/components/common/Money";
import type { Debt } from "@finance/types/domain";
import type { DebtPaymentData } from "@finance/hooks/useDebts";
import { useT, fmt } from "../../../../lib/i18n";

interface DebtPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  debt: Debt;
  onPay: (debtId: number, data: DebtPaymentData) => Promise<void>;
}

export function DebtPaymentDialog({
  open,
  onOpenChange,
  debt,
  onPay,
}: DebtPaymentDialogProps) {
  const f = useT().finance;
  const c = f.common;
  const d = f.debts;
  const v = f.validation;
  const schema = useMemo(
    () =>
      z.object({
        date: z.string().min(1),
        amount: z.number({ message: v.amountRequired }).positive(),
        capitalAmount: z.number().min(0),
        interestAmount: z.number().min(0),
      }),
    [v],
  );
  type FormValues = z.infer<typeof schema>;
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      date: new Date().toISOString().slice(0, 10),
      amount: debt.monthlyPayment,
      capitalAmount: debt.monthlyPayment,
      interestAmount: 0,
    },
  });

  const amount = watch("amount");
  const interestAmount = watch("interestAmount");

  // Auto-calculate capital when amount or interest changes
  useEffect(() => {
    const autoCapital = Math.max(0, (amount || 0) - (interestAmount || 0));
    setValue("capitalAmount", autoCapital);
  }, [amount, interestAmount, setValue]);

  async function handleFormSubmit(values: FormValues) {
    await onPay(debt.id!, {
      date: values.date,
      amount: values.amount,
      capitalAmount: values.capitalAmount,
      interestAmount: values.interestAmount,
    });
    reset();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-serif text-xl">
            {fmt(d.payInstallmentTitle, { name: debt.name })}
          </DialogTitle>
        </DialogHeader>

        <div className="mb-3 rounded-md bg-surface-2 px-3 py-2 text-[13px]">
          <div className="flex items-center justify-between">
            <span className="text-text-muted">{d.currentBalance}</span>
            <Money
              amount={debt.currentBalance}
              currency={debt.currency}
              variant="inline"
              className="font-mono"
            />
          </div>
          {debt.interestRate > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-text-muted">{d.interestRateLabel}</span>
              <span className="font-mono">{debt.interestRate}% EA</span>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit(handleFormSubmit)} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label>{c.date}</Label>
            <Input type="date" {...register("date")} />
          </div>

          <div className="grid gap-1.5">
            <Label>{c.amount}</Label>
            <Input
              type="number"
              step="any"
              {...register("amount", { valueAsNumber: true })}
              className="font-mono"
              autoFocus
            />
            {errors.amount && (
              <p className="text-[12px] text-danger-strong">
                {errors.amount.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-[1fr_1fr] gap-3">
            <div className="grid gap-1.5">
              <Label>{d.interest}</Label>
              <Input
                type="number"
                step="any"
                {...register("interestAmount", { valueAsNumber: true })}
                className="font-mono"
              />
            </div>
            <div className="grid gap-1.5">
              <Label>{d.capitalAuto}</Label>
              <Input
                type="number"
                step="any"
                {...register("capitalAmount", { valueAsNumber: true })}
                className="font-mono bg-surface-2"
                readOnly
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {c.cancel}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? d.processing : d.pay}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
