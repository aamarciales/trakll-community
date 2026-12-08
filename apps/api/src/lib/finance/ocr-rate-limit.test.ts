import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { getFinanceDb } from "../../db/finance-db";
import {
  assertOcrQuota,
  isOcrUnlimitedAccount,
  OCR_DAILY_USER_LIMIT,
  OcrRateLimitError,
  recordOcrScan,
  todayUtc,
} from "./ocr-rate-limit";

describe("OCR account exemption", () => {
  it("applies only to the configured user", () => {
    expect(isOcrUnlimitedAccount("user_demo_owner", "user_demo_owner")).toBe(true);
    expect(isOcrUnlimitedAccount("user_demo_guest", "user_demo_owner")).toBe(false);
    expect(isOcrUnlimitedAccount("user_demo_owner")).toBe(false);
  });
});

describe("OCR user quota", () => {
  it("trips user cap across multiple device ids", async () => {
    const db = getFinanceDb(env.DB);
    const userId = "user_ocr_cap";
    const scanDate = todayUtc();

    for (let i = 0; i < OCR_DAILY_USER_LIMIT; i++) {
      await recordOcrScan(db, `device-a-${i}`, userId, scanDate);
    }

    await expect(
      assertOcrQuota(db, "device-b-fresh", userId),
    ).rejects.toBeInstanceOf(OcrRateLimitError);
  });

  it("skips caps when the account is unlimited", async () => {
    const db = getFinanceDb(env.DB);
    const userId = "user_ocr_unlimited";
    const scanDate = todayUtc();

    for (let i = 0; i < OCR_DAILY_USER_LIMIT; i++) {
      await recordOcrScan(db, `device-u-${i}`, userId, scanDate);
    }

    await expect(
      assertOcrQuota(db, "device-u-fresh", userId, { unlimited: true }),
    ).resolves.toMatchObject({
      daily: { used: 0 },
    });
  });
});
