import { civilWeekday, shiftCivilDate, zonedParts } from "@timeflow/shared";
import { zonedLocalToUtcMs } from "./billable-time";

function bounds(
  year: number,
  month: number,
  day: number,
  timeZone: string,
): { date: string; fromMs: number; toMs: number } {
  const fromMs = zonedLocalToUtcMs(year, month, day, 0, 0, 0, 0, timeZone);
  const next = shiftCivilDate(year, month, day, 1);
  const toMs =
    zonedLocalToUtcMs(next.year, next.month, next.day, 0, 0, 0, 0, timeZone) -
    1;
  const date = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return { date, fromMs, toMs };
}

export function zonedDayBounds(ms: number, timeZone: string) {
  const parts = zonedParts(ms, timeZone);
  return bounds(parts.year, parts.month, parts.day, timeZone);
}

/** `count` civil days ending on the zoned day of `ms`, oldest first. */
export function rollingCivilDays(ms: number, timeZone: string, count: number) {
  const today = zonedParts(ms, timeZone);
  const days = [];
  for (let index = count - 1; index >= 0; index -= 1) {
    const shifted = shiftCivilDate(today.year, today.month, today.day, -index);
    days.push(bounds(shifted.year, shifted.month, shifted.day, timeZone));
  }
  return days;
}

/** Monday 00:00 through the following Monday 00:00 minus 1ms, in `timeZone`. */
export function zonedWeekBounds(ms: number, timeZone: string) {
  const today = zonedParts(ms, timeZone);
  const weekday = civilWeekday(today.year, today.month, today.day);
  const daysFromMonday = weekday === 0 ? 6 : weekday - 1;
  const monday = shiftCivilDate(
    today.year,
    today.month,
    today.day,
    -daysFromMonday,
  );
  const next = shiftCivilDate(monday.year, monday.month, monday.day, 7);
  const fromMs = zonedLocalToUtcMs(
    monday.year,
    monday.month,
    monday.day,
    0,
    0,
    0,
    0,
    timeZone,
  );
  const endExclusive = zonedLocalToUtcMs(
    next.year,
    next.month,
    next.day,
    0,
    0,
    0,
    0,
    timeZone,
  );
  return { fromMs, toMs: endExclusive - 1 };
}
