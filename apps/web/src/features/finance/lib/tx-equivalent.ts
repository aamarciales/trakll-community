import type { Currency, Transaction } from "@finance/types/domain";
import { getFinanceCurrency } from "@timeflow/shared";

export interface TxEquivalent {
  amount: number;
  currency: Currency;
}

/**
 * Equivalent column for the transactions table.
 * Historical rows keep their saved currency; USD rows use the secondary currency
 * that was active when the transaction was recorded.
 */
export function getTxEquivalent(
  tx: Pick<
    Transaction,
    "currency" | "amountInBase" | "amountInSecondary" | "secondaryCurrency"
  >,
  _currentSecondary: Currency,
): TxEquivalent | null {
  if (tx.currency === "USD") {
    if (tx.amountInSecondary == null) return null;
    return {
      amount: tx.amountInSecondary,
      currency: (tx.secondaryCurrency ?? "COP") as Currency,
    };
  }

  if (tx.currency === "EUR") {
    return { amount: tx.amountInBase, currency: "USD" };
  }

  // Local currency (COP, VES, MXN, …) → USD equivalent
  return { amount: tx.amountInBase, currency: "USD" };
}

/** Convert USD totals to the user's current secondary currency (today's FX). */
export function usdTotalToSecondary(
  usd: number,
  trm: number,
  secondaryCurrency: Currency,
): number {
  const meta = getFinanceCurrency(secondaryCurrency);
  if (meta.decimals === 0) return Math.round(usd * trm);
  return Math.round(usd * trm * 100) / 100;
}
