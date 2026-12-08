import { and, count, eq, gte, lte } from "drizzle-orm";
import { financeOcrScans } from "../../db/finance-schema";
import type { FinanceDb } from "../../db/finance-db";

export const OCR_DAILY_DEVICE_LIMIT = 8;
export const OCR_WEEKLY_DEVICE_LIMIT = 30;
export const OCR_MONTHLY_DEVICE_LIMIT = 60;

export const OCR_DAILY_USER_LIMIT = 16;
export const OCR_WEEKLY_USER_LIMIT = 60;
export const OCR_MONTHLY_USER_LIMIT = 120;

/** An installation may exempt one verified account from its OCR quota. */
export function isOcrUnlimitedAccount(userId: string, exemptUserId?: string): boolean {
  return Boolean(exemptUserId && userId === exemptUserId);
}

export type OcrQuotaPeriod = "day" | "week" | "month";

export interface OcrQuotaWindow {
  used: number;
  limit: number;
  remaining: number;
  periodStart: string;
  periodEnd: string;
}

export interface OcrDeviceQuota {
  scanDate: string;
  daily: OcrQuotaWindow;
  weekly: OcrQuotaWindow;
  monthly: OcrQuotaWindow;
}

export function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

export function utcDateRange(reference = new Date()): {
  start: string;
  end: string;
} {
  const day = todayUtcFrom(reference);
  return { start: day, end: day };
}

export function utcWeekRange(reference = new Date()): {
  start: string;
  end: string;
} {
  const anchor = new Date(
    Date.UTC(
      reference.getUTCFullYear(),
      reference.getUTCMonth(),
      reference.getUTCDate(),
    ),
  );
  const weekday = anchor.getUTCDay();
  const mondayOffset = weekday === 0 ? -6 : 1 - weekday;
  anchor.setUTCDate(anchor.getUTCDate() + mondayOffset);

  const start = anchor.toISOString().slice(0, 10);
  const endDate = new Date(anchor);
  endDate.setUTCDate(endDate.getUTCDate() + 6);
  return { start, end: endDate.toISOString().slice(0, 10) };
}

export function utcMonthRange(reference = new Date()): {
  start: string;
  end: string;
} {
  const year = reference.getUTCFullYear();
  const month = reference.getUTCMonth();
  const start = `${year}-${String(month + 1).padStart(2, "0")}-01`;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const end = `${year}-${String(month + 1).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  return { start, end };
}

function todayUtcFrom(reference: Date): string {
  return reference.toISOString().slice(0, 10);
}

export function parseDeviceId(header: string | undefined): string | null {
  if (!header) return null;
  const trimmed = header.trim();
  if (trimmed.length < 16 || trimmed.length > 128) return null;
  if (!/^[a-zA-Z0-9_-]+$/.test(trimmed)) return null;
  return trimmed;
}

export async function getOcrDeviceUsage(
  db: FinanceDb,
  deviceId: string,
  scanDate = todayUtc(),
): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(financeOcrScans)
    .where(
      and(
        eq(financeOcrScans.deviceId, deviceId),
        eq(financeOcrScans.scanDate, scanDate),
      ),
    );
  return row?.n ?? 0;
}

export async function getOcrUserUsageInRange(
  db: FinanceDb,
  userId: string,
  start: string,
  end: string,
): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(financeOcrScans)
    .where(
      and(
        eq(financeOcrScans.userId, userId),
        gte(financeOcrScans.scanDate, start),
        lte(financeOcrScans.scanDate, end),
      ),
    );
  return row?.n ?? 0;
}

export async function getOcrDeviceUsageInRange(
  db: FinanceDb,
  deviceId: string,
  start: string,
  end: string,
): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(financeOcrScans)
    .where(
      and(
        eq(financeOcrScans.deviceId, deviceId),
        gte(financeOcrScans.scanDate, start),
        lte(financeOcrScans.scanDate, end),
      ),
    );
  return row?.n ?? 0;
}

function buildQuotaWindow(
  used: number,
  limit: number,
  periodStart: string,
  periodEnd: string,
): OcrQuotaWindow {
  return {
    used,
    limit,
    remaining: Math.max(0, limit - used),
    periodStart,
    periodEnd,
  };
}

export async function getOcrDeviceQuota(
  db: FinanceDb,
  deviceId: string,
  reference = new Date(),
): Promise<OcrDeviceQuota> {
  const scanDate = todayUtcFrom(reference);
  const dailyRange = utcDateRange(reference);
  const weeklyRange = utcWeekRange(reference);
  const monthlyRange = utcMonthRange(reference);

  const [dailyUsed, weeklyUsed, monthlyUsed] = await Promise.all([
    getOcrDeviceUsageInRange(db, deviceId, dailyRange.start, dailyRange.end),
    getOcrDeviceUsageInRange(db, deviceId, weeklyRange.start, weeklyRange.end),
    getOcrDeviceUsageInRange(
      db,
      deviceId,
      monthlyRange.start,
      monthlyRange.end,
    ),
  ]);

  return {
    scanDate,
    daily: buildQuotaWindow(
      dailyUsed,
      OCR_DAILY_DEVICE_LIMIT,
      dailyRange.start,
      dailyRange.end,
    ),
    weekly: buildQuotaWindow(
      weeklyUsed,
      OCR_WEEKLY_DEVICE_LIMIT,
      weeklyRange.start,
      weeklyRange.end,
    ),
    monthly: buildQuotaWindow(
      monthlyUsed,
      OCR_MONTHLY_DEVICE_LIMIT,
      monthlyRange.start,
      monthlyRange.end,
    ),
  };
}

async function assertUserOcrQuota(
  db: FinanceDb,
  userId: string,
  reference = new Date(),
): Promise<void> {
  const dailyRange = utcDateRange(reference);
  const weeklyRange = utcWeekRange(reference);
  const monthlyRange = utcMonthRange(reference);

  const [dailyUsed, weeklyUsed, monthlyUsed] = await Promise.all([
    getOcrUserUsageInRange(db, userId, dailyRange.start, dailyRange.end),
    getOcrUserUsageInRange(db, userId, weeklyRange.start, weeklyRange.end),
    getOcrUserUsageInRange(db, userId, monthlyRange.start, monthlyRange.end),
  ]);

  if (dailyUsed >= OCR_DAILY_USER_LIMIT) {
    throw new OcrRateLimitError("day", dailyUsed, OCR_DAILY_USER_LIMIT);
  }
  if (weeklyUsed >= OCR_WEEKLY_USER_LIMIT) {
    throw new OcrRateLimitError("week", weeklyUsed, OCR_WEEKLY_USER_LIMIT);
  }
  if (monthlyUsed >= OCR_MONTHLY_USER_LIMIT) {
    throw new OcrRateLimitError("month", monthlyUsed, OCR_MONTHLY_USER_LIMIT);
  }
}

export async function assertOcrQuota(
  db: FinanceDb,
  deviceId: string,
  userId: string,
  options?: { unlimited?: boolean },
): Promise<OcrDeviceQuota> {
  if (options?.unlimited) {
    return getOcrDeviceQuota(db, deviceId);
  }

  await assertUserOcrQuota(db, userId);
  const quota = await getOcrDeviceQuota(db, deviceId);

  if (quota.daily.used >= OCR_DAILY_DEVICE_LIMIT) {
    throw new OcrRateLimitError(
      "day",
      quota.daily.used,
      OCR_DAILY_DEVICE_LIMIT,
    );
  }
  if (quota.weekly.used >= OCR_WEEKLY_DEVICE_LIMIT) {
    throw new OcrRateLimitError(
      "week",
      quota.weekly.used,
      OCR_WEEKLY_DEVICE_LIMIT,
    );
  }
  if (quota.monthly.used >= OCR_MONTHLY_DEVICE_LIMIT) {
    throw new OcrRateLimitError(
      "month",
      quota.monthly.used,
      OCR_MONTHLY_DEVICE_LIMIT,
    );
  }

  return quota;
}

export async function recordOcrScan(
  db: FinanceDb,
  deviceId: string,
  userId: string,
  scanDate = todayUtc(),
): Promise<void> {
  await db.insert(financeOcrScans).values({
    deviceId,
    userId,
    scanDate,
    scannedAt: new Date().toISOString(),
  });
}

export class OcrRateLimitError extends Error {
  readonly period: OcrQuotaPeriod;
  readonly used: number;
  readonly limit: number;

  constructor(period: OcrQuotaPeriod, used: number, limit: number) {
    super(`OCR ${period} limit reached (${limit} scans per device).`);
    this.name = "OcrRateLimitError";
    this.period = period;
    this.used = used;
    this.limit = limit;
  }
}

export function ocrRateLimitMessage(period: OcrQuotaPeriod): string {
  switch (period) {
    case "day":
      return "Límite diario alcanzado: máximo 8 escaneos por dispositivo. Vuelve mañana.";
    case "week":
      return "Límite semanal alcanzado: máximo 30 escaneos por dispositivo. Vuelve la próxima semana.";
    case "month":
      return "Límite mensual alcanzado: máximo 60 escaneos por dispositivo. Vuelve el próximo mes.";
  }
}
