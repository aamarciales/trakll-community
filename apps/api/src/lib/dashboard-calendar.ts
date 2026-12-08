import {
  monthBoundsMs,
  monthKeyFromStartedAt,
  zonedLocalToUtcMs,
} from "./billable-time";

/** Civil calendar dates are shifted in UTC, then converted to actual zoned boundaries. */
export function dashboardCalendar(now: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const num = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  const today = Date.UTC(num("year"), num("month") - 1, num("day"));
  const monday = today - ((new Date(today).getUTCDay() + 6) % 7) * 86400_000;
  const weekDays = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(monday + index * 86400_000);
    const boundary = (offset: number) =>
      zonedLocalToUtcMs(
        day.getUTCFullYear(),
        day.getUTCMonth() + 1,
        day.getUTCDate() + offset,
        0,
        0,
        0,
        0,
        timeZone,
      );
    return {
      date: day.toISOString().slice(0, 10),
      fromMs: boundary(0),
      toMs: boundary(1) - 1,
    };
  });
  const current = monthKeyFromStartedAt(now, timeZone);
  const months = Array.from({ length: 6 }, (_, index) => {
    const month = new Date(
      Date.UTC(current.year, current.month - 1 - (5 - index), 1),
    );
    return {
      month: month.toISOString().slice(0, 7),
      ...monthBoundsMs(
        month.getUTCFullYear(),
        month.getUTCMonth() + 1,
        timeZone,
      ),
    };
  });
  return { weekDays, months };
}
