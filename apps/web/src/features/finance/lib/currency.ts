import type { Currency } from "@finance/types/domain";
import { isLocalFinanceCurrency } from "@timeflow/shared";

/** Local currency units per 1 USD (stored as `trm` on transactions). */
export interface FxRatesInput {
  trm: number;
  eurToUsd: number;
}

function roundSecondary(amount: number, currency: Currency): number {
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
  currency: Currency,
  rates: FxRatesInput,
): number {
  if (currency === "USD") return amount;
  if (currency === "EUR") return amount * rates.eurToUsd;
  return amount / rates.trm;
}

/** Convierte un monto entre monedas usando tasas proporcionadas. */
export function convertAmount(
  amount: number,
  from: Currency,
  to: Currency,
  rates: FxRatesInput,
): number {
  if (from === to) return amount;
  const inUsd = toUsd(amount, from, rates);
  if (to === "USD") return inUsd;
  if (to === "EUR") return Math.round((inUsd / rates.eurToUsd) * 100) / 100;
  return roundSecondary(inUsd * rates.trm, to);
}

/**
 * Dado un monto y su moneda, calcula los equivalentes en base (USD)
 * y secundaria (moneda local configurada) según las tasas del día.
 */
export function getEquivalentAmounts(
  amount: number,
  currency: Currency,
  secondaryCurrency: Currency,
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

interface AccountLike {
  currency: Currency;
}

/**
 * When the user provides an actualAmount (real debit in account currency),
 * compute effective TRM and adjusted amounts. Falls back to official rates otherwise.
 */
export function computeAmountsWithActual(
  amount: number,
  currency: Currency,
  account: AccountLike | undefined,
  actualAmount: number | null | undefined,
  secondaryCurrency: Currency,
  rates: FxRatesInput,
): {
  amountInBase: number;
  amountInSecondary: number;
  accountAmount: number | null;
  trm: number;
} {
  const equivalents = getEquivalentAmounts(
    amount,
    currency,
    secondaryCurrency,
    rates,
  );
  const hasActualAmount = actualAmount != null;

  const accountAmount = !account
    ? null
    : account.currency === currency
      ? amount
      : hasActualAmount
        ? actualAmount
        : account.currency === "USD"
          ? equivalents.amountInBase
          : account.currency === secondaryCurrency
            ? equivalents.amountInSecondary
            : null;

  if (!account || !hasActualAmount || account.currency === currency) {
    return { ...equivalents, accountAmount, trm: rates.trm };
  }

  if (
    amount !== 0 &&
    currency === "USD" &&
    account.currency === secondaryCurrency
  ) {
    return {
      amountInBase: amount,
      amountInSecondary: actualAmount,
      accountAmount,
      trm: actualAmount / amount,
    };
  }

  if (
    actualAmount !== 0 &&
    currency === secondaryCurrency &&
    account.currency === "USD"
  ) {
    return {
      amountInBase: actualAmount,
      amountInSecondary: amount,
      accountAmount,
      trm: amount / actualAmount,
    };
  }

  return { ...equivalents, accountAmount, trm: rates.trm };
}

interface EditedAccountAmountInput {
  derivedAccountAmount: number | null;
  nextAccountId: string | null | undefined;
  previousAccountId: string | null | undefined;
  previousAccountAmount: number | null | undefined;
  accountIsActive: boolean;
}

export function isUnchangedUnavailableAccount(
  nextAccountId: string | null | undefined,
  previousAccountId: string | null | undefined,
  accountIsActive: boolean,
): boolean {
  return (
    !accountIsActive &&
    nextAccountId != null &&
    nextAccountId === previousAccountId
  );
}

/** Keeps an archived account's stored movement intact unless it is unlinked. */
export function resolveEditedAccountAmount({
  derivedAccountAmount,
  nextAccountId,
  previousAccountId,
  previousAccountAmount,
  accountIsActive,
}: EditedAccountAmountInput): number | null {
  if (nextAccountId == null) return null;
  if (
    isUnchangedUnavailableAccount(
      nextAccountId,
      previousAccountId,
      accountIsActive,
    ) &&
    previousAccountAmount != null
  ) {
    return previousAccountAmount;
  }
  return derivedAccountAmount;
}

export function requiresFxRate(currency: Currency): boolean {
  return isLocalFinanceCurrency(currency);
}
