import { useMemo } from "react";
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
import type { Goal } from "@finance/types/domain";
import { useT, fmt } from "../../../../lib/i18n";

interface GoalContributeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal: Goal;
  onContribute: (goalId: number, amount: number) => Promise<void>;
}

export function GoalContributeDialog({
  open,
  onOpenChange,
  goal,
  onContribute,
}: GoalContributeDialogProps) {
  const f = useT().finance;
  const c = f.common;
  const g = f.goals;
  const v = f.validation;
  const schema = useMemo(
    () =>
      z.object({
        amount: z
          .number({ message: v.amountRequired })
          .positive(v.mustBePositive),
      }),
    [v],
  );
  type FormValues = z.infer<typeof schema>;
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { amount: goal.monthlyContribution ?? 0 },
  });

  const remaining = goal.targetAmount - goal.currentAmount;

  async function handleFormSubmit(values: FormValues) {
    await onContribute(goal.id!, values.amount);
    reset();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-serif text-xl">
            {fmt(g.contribute, { name: goal.name })}
          </DialogTitle>
        </DialogHeader>

        <div className="mb-3 rounded-md bg-surface-2 px-3 py-2 text-[13px]">
          <div className="flex items-center justify-between">
            <span className="text-text-muted">{g.current}</span>
            <Money
              amount={goal.currentAmount}
              currency={goal.currency}
              variant="inline"
              className="font-mono"
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-text-muted">{g.remaining}</span>
            <Money
              amount={Math.max(0, remaining)}
              currency={goal.currency}
              variant="inline"
              className="font-mono"
            />
          </div>
        </div>

        <form onSubmit={handleSubmit(handleFormSubmit)} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label>{g.contributeAmount}</Label>
            <Input
              type="number"
              step="any"
              max={remaining > 0 ? remaining : undefined}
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

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {c.cancel}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? c.saving : g.contributeBtn}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
