import {
  type FinanceCurrencyCode,
  isLocalFinanceCurrency,
} from "@timeflow/shared";

export type FinanceCurrency = FinanceCurrencyCode;

export interface FxRatesInput {
  /** Local currency units per 1 USD (stored as `trm` on transactions). */
  trm: number;
  eurToUsd: number;
}

function roundSecondary(amount: number, currency: FinanceCurrencyCode): number {
  if (
    currency === "COP" ||
    currency === "CLP" ||
    currency === "PYG" ||
    currency === "CRC"
  ) {
    return Math.round(amount);
  }
  return Math.round(amount * 100) / 100;
}

function toUsd(
  amount: number,
  currency: FinanceCurrencyCode,
  rates: FxRatesInput,
): number {
  if (currency === "USD") return amount;
  if (currency === "EUR") return amount * rates.eurToUsd;
  return amount / rates.trm;
}

/** Convert amount between currencies using provided rates. */
export function convertAmount(
  amount: number,
  from: FinanceCurrencyCode,
  to: FinanceCurrencyCode,
  rates: FxRatesInput,
): number {
  if (from === to) return amount;
  const inUsd = toUsd(amount, from, rates);
  if (to === "USD") return inUsd;
  if (to === "EUR") return Math.round((inUsd / rates.eurToUsd) * 100) / 100;
  return roundSecondary(inUsd * rates.trm, to);
}

/** USD base + secondary-local equivalents for a given amount and currency. */
export function getEquivalentAmounts(
  amount: number,
  currency: FinanceCurrencyCode,
  secondaryCurrency: FinanceCurrencyCode,
  rates: FxRatesInput,
): { amountInBase: number; amountInSecondary: number } {
  const amountInBase =
    currency === "USD"
      ? amount
      : currency === "EUR"
        ? Math.round(amount * rates.eurToUsd * 100) / 100
        : Math.round((amount / rates.trm) * 100) / 100;

  const amountInSecondary =
    currency === secondaryCurrency
      ? amount
      : roundSecondary(amountInBase * rates.trm, secondaryCurrency);

  return { amountInBase, amountInSecondary };
}

export function requiresFxRate(currency: FinanceCurrencyCode): boolean {
  return isLocalFinanceCurrency(currency);
}
