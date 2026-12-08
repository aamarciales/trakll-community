import { format, isValid } from "date-fns";
import { displayLocale } from "./locale";

/** Format an instant; returns an em dash when the value is not a valid date. */
export function safeFormat(
  value: Date | number | string | null | undefined,
  pattern: string,
  withLocale = true,
): string {
  if (value == null || value === "") return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (!isValid(date)) return "—";
  return withLocale
    ? format(date, pattern, { locale: displayLocale })
    : format(date, pattern);
}
