import type { Currency } from "@finance/types/domain";
import { getFinanceCurrency, type FinanceCurrencyCode } from "@timeflow/shared";
import { numberLocale } from "@finance/lib/locale";

/**
 * Currency display for the UI (en-US number formatting).
 * `amount` is in whole currency units (not cents).
 */
export function formatMoney(amount: number, currency: Currency): string {
  const meta = getFinanceCurrency(currency);
  const formatted = new Intl.NumberFormat(numberLocale, {
    maximumFractionDigits: meta.decimals,
    minimumFractionDigits: meta.decimals,
  }).format(Math.abs(amount));
  const sign = amount < 0 ? "−" : "";

  if (currency === "USD") return `${sign}USD ${formatted}`;
  if (meta.usesDollarSymbol) return `${sign}$${formatted}`;
  return `${sign}${formatted} ${currency}`;
}

/** Compact amount for KPIs (currency shown separately by <Money>). */
export function formatAmountOnly(amount: number, currency: Currency): string {
  const meta = getFinanceCurrency(currency);
  return new Intl.NumberFormat(numberLocale, {
    maximumFractionDigits: meta.decimals,
    minimumFractionDigits: meta.decimals,
  }).format(Math.abs(amount));
}

/** Secondary/local currency line under USD KPIs (e.g. "$4,087 COP" or "$17.25 MXN"). */
export function formatSecondaryAmount(
  amount: number,
  currency: FinanceCurrencyCode,
): string {
  const meta = getFinanceCurrency(currency);
  const formatted = new Intl.NumberFormat(numberLocale, {
    maximumFractionDigits: meta.decimals,
    minimumFractionDigits: meta.decimals,
  }).format(Math.abs(amount));
  const sign = amount < 0 ? "−" : "";
  const prefix = meta.usesDollarSymbol ? "$" : "";
  return `${sign}${prefix}${formatted} ${currency}`;
}

/** FX rate display: "$4,087.30" (always 2 decimals). */
export function formatTRM(rate: number): string {
  const formatted = new Intl.NumberFormat(numberLocale, {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  }).format(rate);
  return `$${formatted}`;
}

export function formatPercent(value: number, fractionDigits = 1): string {
  return `${value.toFixed(fractionDigits)}%`;
}

export function currencyFractionDigits(currency: Currency): number {
  return getFinanceCurrency(currency).decimals;
}
