// Display formatter for money. Amounts are integer cents. See docs/04-conventions.md.

export function amountCents(seconds: number, rateCents: number): number {
  return Math.round((seconds / 3600) * rateCents);
}

type FractionDigits = { min: number; max: number };

/**
 * USD and EUR stay at 2 decimals. COP keeps a cent when there is one
 * (maximum 2) and drops ".00" on a whole peso (minimum 0).
 */
function currencyFractionDigits(currency: string): FractionDigits {
  if (currency === "COP") return { min: 0, max: 2 };
  try {
    const digits = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
    }).resolvedOptions().maximumFractionDigits;
    const n = typeof digits === "number" ? digits : 2;
    return { min: n, max: n };
  } catch {
    return { min: 2, max: 2 };
  }
}

/** Intl with minimumFractionDigits 0 prints 0.5. A cent still has two places. */
function padFraction(formatted: string, max: number): string {
  const dot = formatted.indexOf(".");
  if (dot < 0) return formatted;
  const frac = formatted.slice(dot + 1);
  if (frac.length >= max) return formatted;
  return formatted + "0".repeat(max - frac.length);
}

/** True for "0" and "0.00". The caller has already removed the minus. */
function isZeroAmount(formatted: string): boolean {
  return /^0(?:\.0+)?$/.test(formatted.replace(/,/g, ""));
}

function formatMajor(amountCents: number, digits: FractionDigits): string {
  const negative = amountCents < 0;
  let formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: digits.min,
    maximumFractionDigits: digits.max,
  }).format(Math.abs(amountCents) / 100);
  if (digits.min < digits.max) formatted = padFraction(formatted, digits.max);
  // A value that rounds to zero must not render as "-$0" or "-$0.00".
  if (!negative || isZeroAmount(formatted)) return formatted;
  return `-${formatted}`;
}

function withCurrencyMark(body: string, currency: string): string {
  if (currency === "EUR") return `${body} €`;
  // Sign stays in front of the dollar mark: "-$0.12", not "$-0.12".
  if (body.startsWith("-")) return `-$${body.slice(1)}`;
  return `$${body}`;
}

/** Values (totals, rows, tooltips). Digits follow the currency, never the magnitude. */
export function formatMoney(amountCents: number, currency: string): string {
  return withCurrencyMark(
    formatMajor(amountCents, currencyFractionDigits(currency)),
    currency,
  );
}

/**
 * Earnings chart Y-axis only. A full label such as "$4,200,000" or
 * "$1,250.00" does not fit, so ticks are compact ($4.2M, $1.2k, $950).
 * A tick that rounds to zero has no minus sign. Tooltips and every other
 * amount stay on formatMoney.
 */
export function formatMoneyAxisTick(
  amountCents: number,
  currency: string,
): string {
  return withCurrencyMark(formatCompactMajor(amountCents), currency);
}

function formatCompactMajor(amountCents: number): string {
  const negative = amountCents < 0;
  const body = compactMagnitude(Math.abs(amountCents) / 100);
  if (!negative || isZeroAmount(body)) return body;
  return `-${body}`;
}

function compactMagnitude(major: number): string {
  if (major >= 1_000_000) return scaled(major / 1_000_000, "M");
  if (major >= 1_000) return scaled(major / 1_000, "k");
  const rounded = Math.round(major);
  if (rounded >= 1_000) return scaled(rounded / 1_000, "k");
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(rounded);
}

function scaled(value: number, suffix: "k" | "M"): string {
  const rounded = Math.round(value * 10) / 10;
  if (suffix === "k" && rounded >= 1_000) return scaled(rounded / 1_000, "M");
  const text = Number.isInteger(rounded)
    ? String(Math.trunc(rounded))
    : rounded.toFixed(1);
  return `${text}${suffix}`;
}

// Durations are seconds -> "H:MM:SS".
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}
