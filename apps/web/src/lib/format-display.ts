// Locale-aware display helpers for the Foco bento UI. Amounts stay integer cents.

function formatAmount(
  amount: number,
  currency: string,
  minFrac: number,
  maxFrac: number,
): string {
  const locale = "en-US";
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: minFrac,
    maximumFractionDigits: maxFrac,
  }).format(amount);
}

/**
 * Authoritative Trak money display. Alias of `formatMoney` in `./money.ts`.
 * Digits follow the currency. Value labels are not compact: dropping cents
 * by magnitude made $143.50 render as $144.
 */
export { formatMoney as formatMoneyExact } from "./money";

export function formatRatePerHour(rateCents: number, currency: string): string {
  const amount = rateCents / 100;
  const formatted = formatAmount(amount, currency, 0, 0);
  if (currency === "EUR") return `${formatted} €/h`;
  return `$${formatted}/h`;
}

/** Suffix for rate inputs (e.g. "$/h", "€/h"). */
export function currencyRateAffix(currency: string): string {
  return currency === "EUR" ? "€/h" : "$/h";
}

/** "45 min" for sub-hour or "34 h 12 m" for longer spans. */
export function formatDurationHuman(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  // Sub-hour used to render "45:00" (min:sec), which reads as 45 hours next
  // to "5.5 h" figures — spell the unit out instead.
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} m`;
}

/** Decimal hours for stat cards: "5.5 h" (dot decimal, same style as money); "45 min" sub-hour. */
export function formatHoursDecimal(seconds: number): string {
  const h = seconds / 3600;
  if (h < 1) return formatDurationHuman(seconds);
  return `${h.toFixed(1)} h`;
}

/** Short duration for switch-list rows: "2:47" or "0:48". */
export function formatDurationShort(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}`;
  return `${m}:${String(sec).padStart(2, "0")}`;
}

export function formatDurationClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

export function pctChangeLabel(
  current: number,
  previous: number,
): string | null {
  if (previous === 0) return null;
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return null;
  return pct > 0 ? `↑ ${pct}%` : `↓ ${Math.abs(pct)}%`;
}
