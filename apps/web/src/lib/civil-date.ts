import { parseCivilDateKey } from "@timeflow/shared";

/**
 * Local Date for a `yyyy-MM-dd` key.
 * `new Date("yyyy-MM-dd")` and date-fns `parseISO` are UTC midnight, so in
 * Colombia the calendar day labels as the previous day.
 */
export function parseLocalDateKey(dateKey: string): Date {
  const { year, month, day } = parseCivilDateKey(dateKey);
  return new Date(year, month - 1, day);
}
