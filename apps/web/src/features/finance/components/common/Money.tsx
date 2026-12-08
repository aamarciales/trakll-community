import { cn } from "@finance/lib/utils";
import { formatAmountOnly } from "@finance/lib/format";
import { getFinanceCurrency } from "@timeflow/shared";
import type { Currency } from "@finance/types/domain";

interface MoneyProps {
  amount: number;
  currency: Currency;
  /** Display context. */
  variant?: "inline" | "kpi" | "tabular";
  /** Optional converted amount or supporting information. */
  secondary?: string;
  /** Include a plus sign for positive amounts. */
  signed?: boolean;
  className?: string;
}

function formatInline(
  amount: number,
  currency: Currency,
  sign: string,
): string {
  const formatted = formatAmountOnly(amount, currency);
  const meta = getFinanceCurrency(currency);
  if (currency === "USD") return `${sign}USD ${formatted}`;
  if (meta.usesDollarSymbol) return `${sign}$${formatted}`;
  return `${sign}${formatted} ${currency}`;
}

/**
 * Shared monetary display across Finance.
 */
export function Money({
  amount,
  currency,
  variant = "inline",
  secondary,
  signed = false,
  className,
}: MoneyProps) {
  const isNegative = amount < 0;
  const isPositive = amount > 0;
  const sign = isNegative ? "−" : signed && isPositive ? "+" : "";
  const formatted = formatAmountOnly(amount, currency);
  const meta = getFinanceCurrency(currency);
  const symbol = meta.usesDollarSymbol ? "$" : currency;

  if (variant === "kpi") {
    return (
      <div className={cn("leading-none", className)}>
        <div className="pt-money-value">
          <span className="pt-money-currency">{symbol}</span>
          {sign}
          {formatted}
        </div>
        {secondary && (
          <div className="mt-1.5 font-mono text-[11.5px] text-text-muted">
            {secondary}
          </div>
        )}
      </div>
    );
  }

  if (variant === "tabular") {
    return (
      <span className={cn("font-mono tabular-nums text-sm", className)}>
        {formatInline(amount, currency, sign)}
      </span>
    );
  }

  return (
    <span className={cn("tabular-nums", className)}>
      {formatInline(amount, currency, sign)}
    </span>
  );
}
