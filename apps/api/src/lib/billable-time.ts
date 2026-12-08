import { and, eq, gte, isNotNull, isNull, lte, SQL } from "drizzle-orm";
import type { getDb } from "../db/client";
import { schema } from "../db/client";
import { amountCents } from "./money";

type Db = ReturnType<typeof getDb>;

export type InvoicedFilter = "unbilled" | "invoiced" | "any";

export type RawBillableRow = {
  id: string;
  description: string;
  projectId: string | null;
  projectName: string | null;
  startedAt: number;
  endedAt: number;
  hourlyRateCents: number;
  invoicedAt: number | null;
};

export function isValidTimeZone(timeZone: string): boolean {
  try {
    Intl.DateTimeFormat("en-US", { timeZone }).format(0);
    return true;
  } catch {
    return false;
  }
}

/** Query `timeZone` or UTC. Returns null when the value is not a valid IANA zone. */
export function resolveTimeZone(raw: string | undefined): string | null {
  const timeZone = raw?.trim() || "UTC";
  return isValidTimeZone(timeZone) ? timeZone : null;
}

/** Offset of `timeZone` at `utcMs`: zoned wall-clock interpreted as UTC, minus the instant. */
function timeZoneOffsetMs(utcMs: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(utcMs));
  const num = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(
    num("year"),
    num("month") - 1,
    num("day"),
    num("hour"),
    num("minute"),
    num("second"),
  );
  return asUtc - utcMs;
}

/** Convert a civil datetime in `timeZone` to a UTC epoch ms. */
export function zonedLocalToUtcMs(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  ms: number,
  timeZone: string,
): number {
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, second, ms);
  const instant = utcGuess - timeZoneOffsetMs(utcGuess, timeZone);
  return utcGuess - timeZoneOffsetMs(instant, timeZone);
}

/** Shared filters for billable completed time belonging to a client. */
export function billableTimeConditions(
  userId: string,
  clientId: string,
  fromMs: number,
  toMs: number,
  invoiced: InvoicedFilter = "unbilled",
) {
  const invoicedClause: SQL | undefined =
    invoiced === "unbilled"
      ? isNull(schema.timeEntries.invoicedAt)
      : invoiced === "invoiced"
        ? isNotNull(schema.timeEntries.invoicedAt)
        : undefined;

  return and(
    eq(schema.timeEntries.ownerUserId, userId),
    eq(schema.projects.clientId, clientId),
    eq(schema.timeEntries.billable, true),
    invoicedClause,
    isNotNull(schema.timeEntries.endedAt),
    isNotNull(schema.timeEntries.hourlyRateCents),
    gte(schema.timeEntries.startedAt, fromMs),
    lte(schema.timeEntries.startedAt, toMs),
  );
}

export async function fetchBillableRows(
  db: Db,
  userId: string,
  clientId: string,
  fromMs: number,
  toMs: number,
  invoiced: InvoicedFilter = "unbilled",
): Promise<RawBillableRow[]> {
  const rows = await db
    .select({
      id: schema.timeEntries.id,
      description: schema.timeEntries.description,
      projectId: schema.timeEntries.projectId,
      projectName: schema.projects.name,
      startedAt: schema.timeEntries.startedAt,
      endedAt: schema.timeEntries.endedAt,
      hourlyRateCents: schema.timeEntries.hourlyRateCents,
      invoicedAt: schema.timeEntries.invoicedAt,
    })
    .from(schema.timeEntries)
    .innerJoin(
      schema.projects,
      eq(schema.timeEntries.projectId, schema.projects.id),
    )
    .where(billableTimeConditions(userId, clientId, fromMs, toMs, invoiced));

  return rows.map((row) => ({
    id: row.id,
    description: row.description,
    projectId: row.projectId,
    projectName: row.projectName,
    startedAt: row.startedAt,
    endedAt: row.endedAt!,
    hourlyRateCents: row.hourlyRateCents!,
    invoicedAt: row.invoicedAt,
  }));
}

export function rowToBillableEntry(row: RawBillableRow) {
  const quantitySeconds = Math.floor((row.endedAt - row.startedAt) / 1000);
  const unitRateCents = row.hourlyRateCents;
  return {
    timeEntryId: row.id,
    description: row.description || row.projectName || "Trabajo",
    projectId: row.projectId,
    projectName: row.projectName,
    startedAt: row.startedAt,
    endedAt: row.endedAt,
    quantitySeconds,
    unitRateCents,
    amountCents: amountCents(quantitySeconds, unitRateCents),
  };
}

/** Calendar month of an instant in the given IANA time zone (matches the log UI). */
export function monthKeyFromStartedAt(
  startedAtMs: number,
  timeZone: string,
): { year: number; month: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
  }).formatToParts(new Date(startedAtMs));
  const year = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  return { year, month };
}

/** Inclusive bounds of a calendar month in `timeZone`. */
export function monthBoundsMs(
  year: number,
  month: number,
  timeZone: string,
): { fromMs: number; toMs: number } {
  const fromMs = zonedLocalToUtcMs(year, month, 1, 0, 0, 0, 0, timeZone);
  const next =
    month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
  const nextStart = zonedLocalToUtcMs(
    next.year,
    next.month,
    1,
    0,
    0,
    0,
    0,
    timeZone,
  );
  return { fromMs, toMs: nextStart - 1 };
}
