import {
  FINANCE_COUNTRY_PRESETS,
  FINANCE_CURRENCIES,
  FINANCE_CURRENCY_CODES,
  getFinanceCurrency,
  getFinanceFxSourceLabel,
  type FinanceCurrencyCode,
} from "@timeflow/shared";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@finance/components/ui/select";

interface FinanceCurrencySelectProps {
  value: FinanceCurrencyCode;
  onValueChange: (value: FinanceCurrencyCode) => void;
  /** Hide USD/EUR from list (for secondary currency picker). */
  localOnly?: boolean;
  triggerClassName?: string;
}

export function FinanceCurrencySelect({
  value,
  onValueChange,
  localOnly = false,
  triggerClassName,
}: FinanceCurrencySelectProps) {
  const codes = localOnly
    ? FINANCE_CURRENCY_CODES.filter((c) => c !== "USD" && c !== "EUR")
    : FINANCE_CURRENCY_CODES;

  return (
    <Select
      value={value}
      onValueChange={(v) => onValueChange(v as FinanceCurrencyCode)}
    >
      <SelectTrigger className={triggerClassName}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {codes.map((code) => {
          const meta = FINANCE_CURRENCIES[code];
          return (
            <SelectItem key={code} value={code}>
              {code} — {meta.labelEs}
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}

export function getSecondaryFxSourceLabel(
  currency: FinanceCurrencyCode,
): string {
  return getFinanceFxSourceLabel(getFinanceCurrency(currency).fxSource);
}

export { FINANCE_COUNTRY_PRESETS };
