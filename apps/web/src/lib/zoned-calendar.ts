import {
  zonedDayKey,
  zonedParts,
  zonedYearMonth,
  type ZonedParts,
} from "@timeflow/shared";

export { zonedDayKey, zonedParts, zonedYearMonth };
export type { ZonedParts };

/** Browser IANA zone, same value the invoice and goals APIs use for buckets. */
export function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function formatZonedWeekdayDate(
  ms: number,
  timeZone: string,
  locale: string,
): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "short",
  }).format(new Date(ms));
}

export function formatZonedDay(
  ms: number,
  timeZone: string,
  locale: string,
): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    day: "numeric",
    month: "short",
  }).format(new Date(ms));
}

export function formatZonedTime(ms: number, timeZone: string): string {
  const parts = zonedParts(ms, timeZone);
  return `${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}`;
}
