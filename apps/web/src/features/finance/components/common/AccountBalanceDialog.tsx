import { useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { financeBalanceCheckpointSchema } from "@timeflow/shared";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@finance/components/ui/dialog";
import { Input } from "@finance/components/ui/input";
import { Button } from "@finance/components/ui/button";
import { useAccounts } from "@finance/hooks/useAccounts";
import type { FinanceAccount } from "@finance/types/domain";
import { fmt, useT } from "../../../../lib/i18n";

export function AccountBalanceDialog({
  account,
  onClose,
}: {
  account: FinanceAccount;
  onClose: () => void;
}) {
  const f = useT().finance;
  const { confirmBalance } = useAccounts();
  const [balance, setBalance] = useState(String(account.currentBalance));
  const [asOfDate, setAsOfDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [mode, setMode] = useState<"current" | "closing">("current");
  const today = format(new Date(), "yyyy-MM-dd");
  const parsed = financeBalanceCheckpointSchema.safeParse({
    balanceCents: Math.round(Number(balance) * 100),
    asOfDate: mode === "current" ? today : asOfDate,
    mode,
  });
  const valid = balance.trim() !== "" && parsed.success && asOfDate <= today;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!valid || !parsed.success) return;
    try {
      await confirmBalance.mutateAsync({ id: account.id, ...parsed.data });
      toast.success(f.accountBalance.saved);
      onClose();
    } catch {
      toast.error(f.accountBalance.error);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !confirmBalance.isPending) onClose();
      }}
    >
      <DialogContent className="max-w-md">
        <DialogTitle>
          {fmt(f.accountBalance.title, { name: account.name })}
        </DialogTitle>
        <DialogDescription>
          {mode === "current"
            ? f.accountBalance.currentHint
            : f.accountBalance.hint}
        </DialogDescription>
        <form onSubmit={(event) => void save(event)} className="space-y-4">
          <label className="block space-y-1.5 text-sm">
            <span>{f.accountBalance.mode}</span>
            <select
              value={mode}
              onChange={(event) =>
                setMode(event.target.value as "current" | "closing")
              }
              className="w-full rounded-md border border-border bg-surface px-3 py-2"
            >
              <option value="current">{f.accountBalance.currentMode}</option>
              <option value="closing">{f.accountBalance.closingMode}</option>
            </select>
          </label>
          <label className="block space-y-1.5 text-sm">
            <span>
              {f.accountBalance.balance} · {account.currency}
            </span>
            <Input
              autoFocus
              required
              type="number"
              step="0.01"
              inputMode="decimal"
              value={balance}
              onChange={(event) => setBalance(event.target.value)}
              className="font-mono tabular-nums"
            />
          </label>
          {mode === "closing" && (
            <label className="block space-y-1.5 text-sm">
              <span>{f.accountBalance.date}</span>
              <Input
                required
                type="date"
                max={today}
                value={asOfDate}
                onChange={(event) => setAsOfDate(event.target.value)}
              />
            </label>
          )}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={confirmBalance.isPending}
              onClick={onClose}
            >
              {f.common.cancel}
            </Button>
            <Button type="submit" disabled={!valid || confirmBalance.isPending}>
              {confirmBalance.isPending
                ? f.common.saving
                : f.accountBalance.save}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
