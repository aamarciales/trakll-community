import { getFinanceCurrency } from "@timeflow/shared";
import type { Currency, FinanceAccount } from "@finance/types/domain";

export interface AccountCapitalRates {
  secondaryCurrency: Currency;
  secondaryUnitsPerUsd: number;
  eurToUsd: number;
}

export interface AccountCapitalRow {
  account: FinanceAccount;
  amountUsd: number;
  amountInSecondary: number;
}

export interface AccountCapitalSummary {
  rows: AccountCapitalRow[];
  totalUsd: number;
  totalInSecondary: number;
}

function accountAmountToUsd(
  amount: number,
  currency: Currency,
  rates: AccountCapitalRates,
): number {
  if (currency === "USD") return amount;
  if (currency === "EUR") return amount * rates.eurToUsd;
  if (currency === rates.secondaryCurrency) {
    return rates.secondaryUnitsPerUsd > 0
      ? amount / rates.secondaryUnitsPerUsd
      : 0;
  }

  const unitsPerUsd = getFinanceCurrency(currency).fallbackUsdRate;
  return unitsPerUsd > 0 ? amount / unitsPerUsd : 0;
}

export function calculateAccountCapital(
  accounts: FinanceAccount[],
  rates: AccountCapitalRates,
): AccountCapitalSummary {
  const rows = accounts.map((account) => {
    const amountUsd = accountAmountToUsd(
      account.currentBalance,
      account.currency,
      rates,
    );
    const amountInSecondary =
      account.currency === rates.secondaryCurrency
        ? account.currentBalance
        : amountUsd * rates.secondaryUnitsPerUsd;

    return { account, amountUsd, amountInSecondary };
  });

  return {
    rows,
    totalUsd: rows.reduce((total, row) => total + row.amountUsd, 0),
    totalInSecondary: rows.reduce(
      (total, row) => total + row.amountInSecondary,
      0,
    ),
  };
}
