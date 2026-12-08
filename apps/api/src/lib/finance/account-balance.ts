import {
  getFinanceCurrency,
  type FinanceCurrencyCode,
  type FinanceBalanceCheckpoint,
} from "@timeflow/shared";

export interface AccountMovementLike {
  amount: number;
  currency: FinanceCurrencyCode;
  amountInBase: number;
  amountInSecondary: number;
  secondaryCurrency?: FinanceCurrencyCode | null;
  accountAmount?: number | null;
}

/** Returns the transaction magnitude expressed in the linked account currency. */
export function getMovementAmountInAccountCurrency(
  transaction: AccountMovementLike,
  accountCurrency: FinanceCurrencyCode,
): number {
  if (transaction.accountAmount != null) return transaction.accountAmount;
  if (transaction.currency === accountCurrency) return transaction.amount;
  if (accountCurrency === "USD") return transaction.amountInBase;
  const transactionSecondaryCurrency = transaction.secondaryCurrency ?? "COP";
  if (transactionSecondaryCurrency === accountCurrency) {
    return transaction.amountInSecondary;
  }

  return getFallbackAccountCurrencyAmount(
    transaction.amountInBase,
    accountCurrency,
  );
}

export function getFallbackAccountCurrencyAmount(
  amountInBase: number,
  accountCurrency: FinanceCurrencyCode,
): number {
  return amountInBase * getFinanceCurrency(accountCurrency).fallbackUsdRate;
}

export function calculateAccountBalance(
  account: {
    id: string;
    currency: FinanceCurrencyCode;
    openingBalance: number;
    openingBalanceDate: string;
    balanceCheckpoint?: FinanceBalanceCheckpoint | null;
  },
  transactions: Array<
    AccountMovementLike & {
      id?: number;
      accountId?: string | null;
      date: string;
      type: string;
      flowDirection?: "inflow" | "outflow" | null;
      reconciliationStatus?: string;
    }
  >,
) {
  const checkpoint = account.balanceCheckpoint;
  const excludedIds = new Set(checkpoint?.excludedTransactionIds ?? []);
  const movement = transactions.reduce((total, tx) => {
    if (
      tx.accountId !== account.id ||
      tx.reconciliationStatus === "duplicate" ||
      tx.reconciliationStatus === "ignored"
    )
      return total;
    if (checkpoint) {
      if (tx.date < checkpoint.asOfDate) return total;
      if (
        tx.date === checkpoint.asOfDate &&
        (checkpoint.mode !== "current" ||
          (tx.id ?? 0) <= (checkpoint.throughTransactionId ?? 0) ||
          excludedIds.has(tx.id ?? 0))
      )
        return total;
    } else if (tx.date < account.openingBalanceDate) return total;
    const direction =
      tx.flowDirection ??
      (tx.type === "income"
        ? "inflow"
        : tx.type === "transfer"
          ? null
          : "outflow");
    if (!direction) return total;
    return (
      total +
      getMovementAmountInAccountCurrency(tx, account.currency) *
        (direction === "inflow" ? 1 : -1)
    );
  }, 0);
  return (
    Math.round(
      ((checkpoint ? checkpoint.balanceCents / 100 : account.openingBalance) +
        movement) *
        100,
    ) / 100
  );
}
