import type { Currency } from "@finance/types/domain";

export interface AccountAmountContext {
  accountId?: string | null;
  currency: Currency;
}

export function shouldClearActualAmount(
  previous: AccountAmountContext,
  next: AccountAmountContext,
): boolean {
  return (
    (previous.accountId ?? null) !== (next.accountId ?? null) ||
    previous.currency !== next.currency
  );
}
