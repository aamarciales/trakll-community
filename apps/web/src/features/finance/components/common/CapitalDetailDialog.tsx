import { useMemo, useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@finance/components/ui/button";
import { AccountBalanceDialog } from "./AccountBalanceDialog";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@finance/components/ui/dialog";
import { Money } from "@finance/components/common/Money";
import { useAccounts } from "@finance/hooks/useAccounts";
import { useFxRates } from "@finance/hooks/useFxRates";
import { useForex } from "@finance/hooks/useForex";
import { calculateAccountCapital } from "@finance/lib/account-capital";
import { formatSecondaryAmount } from "@finance/lib/format";
import type { Currency, FinanceAccount } from "@finance/types/domain";
import { fmt, useT } from "../../../../lib/i18n";

interface CapitalDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  totalCop: number;
  totalUsd: number;
}

export function CapitalDetailDialog({
  open,
  onOpenChange,
  totalCop,
  totalUsd,
}: CapitalDetailDialogProps) {
  const f = useT().finance;
  const c = f.common;
  const [editing, setEditing] = useState<FinanceAccount | null>(null);
  const { accounts } = useAccounts();
  const { trm, secondaryCurrency } = useFxRates();
  const { eurToUsd } = useForex();
  const capital = useMemo(
    () =>
      calculateAccountCapital(accounts, {
        secondaryCurrency,
        secondaryUnitsPerUsd: trm,
        eurToUsd,
      }),
    [accounts, secondaryCurrency, trm, eurToUsd],
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogTitle>{c.capitalDetailTitle}</DialogTitle>
        <div className="space-y-3 pt-2">
          {accounts.length === 0 ? (
            <p className="text-[13px] text-text-muted py-4 text-center">
              {c.capitalDetailNoAccounts}
            </p>
          ) : (
            <>
              {capital.rows.map(({ account, amountInSecondary }) => {
                return (
                  <div
                    key={account.id}
                    className="flex items-center justify-between rounded-lg border border-border px-4 py-3"
                  >
                    <div>
                      <p className="text-[13px] font-medium">
                        {account.name || c.unnamed}
                      </p>
                      <p className="text-[11px] text-text-muted">
                        <Money
                          amount={account.currentBalance}
                          currency={account.currency as Currency}
                        />
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <p className="text-[12px] text-text-muted font-mono">
                        ≈{" "}
                        {formatSecondaryAmount(
                          amountInSecondary,
                          secondaryCurrency,
                        )}
                      </p>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="min-h-11 min-w-11"
                        aria-label={fmt(f.accountBalance.edit, {
                          name: account.name,
                        })}
                        onClick={() => setEditing(account)}
                      >
                        <Pencil className="h-4 w-4" aria-hidden />
                      </Button>
                    </div>
                  </div>
                );
              })}
              <div className="border-t border-border pt-3 flex items-center justify-between">
                <span className="text-[13px] font-medium">{c.total}</span>
                <div className="text-right">
                  <p className="text-[14px] font-semibold">
                    {formatSecondaryAmount(totalCop, secondaryCurrency)}
                  </p>
                  {totalUsd !== 0 && (
                    <p className="text-[11px] text-text-muted">
                      ≈ USD{" "}
                      {totalUsd.toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </p>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
        {editing && (
          <AccountBalanceDialog
            key={editing.id}
            account={editing}
            onClose={() => setEditing(null)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
