import {
  endOfDay,
  endOfMonth,
  endOfWeek,
  endOfYear,
  format,
  isSameDay,
  isSameMonth,
  isSameWeek,
  isSameYear,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
} from "date-fns";
import { parseLocalDateKey } from "../../../lib/civil-date";
import { displayLocale } from "../../../lib/locale";
import { t } from "../../../lib/i18n";

export { parseLocalDateKey };

export type LogRange =
  | { kind: "day"; date: string }
  | { kind: "week"; date: string }
  | { kind: "month"; year: number; month: number }
  | { kind: "year"; year: number }
  | { kind: "range"; from: string; to: string }
  | { kind: "all" };

export function defaultLogRange(): LogRange {
  return { kind: "week", date: format(new Date(), "yyyy-MM-dd") };
}

function validDateKey(value: string | null): value is string {
  if (
    !value ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Number(value.slice(0, 4)) < 1000
  )
    return false;
  const date = parseLocalDateKey(value);
  return !Number.isNaN(date.getTime()) && format(date, "yyyy-MM-dd") === value;
}

export function logRangeFromParams(params: URLSearchParams): LogRange {
  const period = params.get("period");
  if (period === "all") return { kind: "all" };
  if (
    period &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(period) &&
    Number(period.slice(0, 4)) >= 1000
  ) {
    const [year, month] = period.split("-").map(Number);
    return { kind: "month", year: year!, month: month! };
  }
  const kind = params.get("range");
  const date = params.get("date");
  if ((kind === "day" || kind === "week") && validDateKey(date))
    return { kind, date };
  const year = params.get("year");
  if (kind === "year" && year && /^[1-9]\d{3}$/.test(year))
    return { kind, year: Number(year) };
  const from = params.get("from");
  const to = params.get("to");
  if (kind === "range" && validDateKey(from) && validDateKey(to))
    return { kind, from, to };
  return defaultLogRange();
}

export function logRangeToParams(
  range: LogRange,
  previous: URLSearchParams,
): URLSearchParams {
  const params = new URLSearchParams(previous);
  for (const key of ["period", "range", "date", "year", "from", "to"])
    params.delete(key);
  switch (range.kind) {
    case "all":
      params.set("period", "all");
      break;
    case "month":
      params.set(
        "period",
        `${range.year}-${String(range.month).padStart(2, "0")}`,
      );
      break;
    case "day":
    case "week":
      params.set("range", range.kind);
      params.set("date", range.date);
      break;
    case "year":
      params.set("range", "year");
      params.set("year", String(range.year));
      break;
    case "range":
      params.set("range", "range");
      params.set("from", range.from);
      params.set("to", range.to);
      break;
  }
  return params;
}

export function logRangeBounds(range: LogRange): {
  from?: number;
  to?: number;
} {
  switch (range.kind) {
    case "all":
      return {};
    case "day": {
      const d = parseLocalDateKey(range.date);
      return { from: startOfDay(d).getTime(), to: endOfDay(d).getTime() };
    }
    case "week": {
      const d = parseLocalDateKey(range.date);
      return {
        from: startOfWeek(d, { weekStartsOn: 1 }).getTime(),
        to: endOfWeek(d, { weekStartsOn: 1 }).getTime(),
      };
    }
    case "month": {
      const d = new Date(range.year, range.month - 1, 1);
      return { from: startOfMonth(d).getTime(), to: endOfMonth(d).getTime() };
    }
    case "year": {
      const d = new Date(range.year, 0, 1);
      return { from: startOfYear(d).getTime(), to: endOfYear(d).getTime() };
    }
    case "range": {
      const from = parseLocalDateKey(range.from);
      const to = parseLocalDateKey(range.to);
      return {
        from: startOfDay(from <= to ? from : to).getTime(),
        to: endOfDay(to >= from ? to : from).getTime(),
      };
    }
  }
}

function isCurrentDay(date: string): boolean {
  return isSameDay(parseLocalDateKey(date), new Date());
}

function isCurrentWeek(date: string): boolean {
  return isSameWeek(parseLocalDateKey(date), new Date(), { weekStartsOn: 1 });
}

function isCurrentMonth(year: number, month: number): boolean {
  return isSameMonth(new Date(year, month - 1, 1), new Date());
}

function isCurrentYear(year: number): boolean {
  return isSameYear(new Date(year, 0, 1), new Date());
}

export function logRangeLabel(range: LogRange): string {
  switch (range.kind) {
    case "all":
      return t.log.rangeAllTime;
    case "day":
      if (isCurrentDay(range.date)) return t.timer.today;
      return format(parseLocalDateKey(range.date), "d MMM yyyy", {
        locale: displayLocale,
      });
    case "week":
      if (isCurrentWeek(range.date)) return t.timer.thisWeek;
      return t.log.rangeWeekOf.replace(
        "{date}",
        format(parseLocalDateKey(range.date), "d MMM", {
          locale: displayLocale,
        }),
      );
    case "month":
      if (isCurrentMonth(range.year, range.month)) return t.timer.thisMonth;
      return format(new Date(range.year, range.month - 1, 1), "MMMM yyyy", {
        locale: displayLocale,
      });
    case "year":
      if (isCurrentYear(range.year)) return String(range.year);
      return String(range.year);
    case "range": {
      const from = parseLocalDateKey(range.from);
      const to = parseLocalDateKey(range.to);
      const a = from <= to ? from : to;
      const b = to >= from ? to : from;
      return `${format(a, "d MMM", { locale: displayLocale })} – ${format(b, "d MMM yyyy", { locale: displayLocale })}`;
    }
  }
}

export function logRangeSubtitle(
  range: LogRange,
  from: number | undefined,
  to: number | undefined,
): string | null {
  if (range.kind === "all" || from == null || to == null) return null;
  return `${format(from, "d MMM", { locale: displayLocale })} – ${format(to, "d MMM", { locale: displayLocale })}`;
}

export function rangesEqual(a: LogRange, b: LogRange): boolean {
  if (a.kind !== b.kind) return false;
  switch (a.kind) {
    case "all":
      return true;
    case "day":
    case "week":
      return b.kind === a.kind && a.date === b.date;
    case "month":
      return b.kind === "month" && a.year === b.year && a.month === b.month;
    case "year":
      return b.kind === "year" && a.year === b.year;
    case "range":
      return b.kind === "range" && a.from === b.from && a.to === b.to;
  }
}

export function presetToday(): LogRange {
  return { kind: "day", date: format(new Date(), "yyyy-MM-dd") };
}

export function presetThisWeek(): LogRange {
  return { kind: "week", date: format(new Date(), "yyyy-MM-dd") };
}

export function presetThisMonth(): LogRange {
  const now = new Date();
  return { kind: "month", year: now.getFullYear(), month: now.getMonth() + 1 };
}
