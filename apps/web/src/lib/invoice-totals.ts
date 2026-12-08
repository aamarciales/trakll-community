import type { CurrencyAmount, Invoice } from "@timeflow/shared";
import { formatMoneyExact } from "./format-display";

export function invoiceAmounts(invoices: Invoice[]): CurrencyAmount[] {
  const totals = new Map<string, number>();
  for (const invoice of invoices) {
    totals.set(
      invoice.currency,
      (totals.get(invoice.currency) ?? 0) + invoice.totalCents,
    );
  }
  return [...totals]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, cents]) => ({ currency, cents }));
}

export function exactAmountsLabel(
  amounts: CurrencyAmount[],
  fallbackCurrencies: string[] = ["USD"],
): string {
  const values = amounts.length
    ? amounts
    : [...new Set(fallbackCurrencies.length ? fallbackCurrencies : ["USD"])]
        .sort()
        .map((currency) => ({ currency, cents: 0 }));
  return values
    .map(
      ({ cents, currency }) =>
        `${formatMoneyExact(cents, currency)} ${currency}`,
    )
    .join(" · ");
}
