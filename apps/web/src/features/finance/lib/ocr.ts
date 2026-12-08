import { getDeviceId } from "@finance/lib/device-id";

export interface OcrItem {
  description: string;
  quantity: number;
  price: number;
  lineTotal?: number;
  category?: string;
}

/** Small leftover vs the paid total (bag tax, tip) — not a missing product. */
export function ocrResidualCharge(
  itemsTotal: number,
  discount: number,
  paidTotal: number,
): number | null {
  const gap = paidTotal - (itemsTotal - discount);
  if (!Number.isFinite(gap) || Math.abs(gap) < 1) return null;
  const cap = Math.max(100, 0.01 * Math.abs(paidTotal));
  if (Math.abs(gap) > cap) return null;
  return gap;
}

export interface OcrValidation {
  computedSubtotal: number;
  subtotalDelta: number;
  subtotalDeltaPct: number;
  totalCheck: number;
  itemCountMatch: boolean;
}

export interface OcrQuotaWindow {
  used: number;
  limit: number;
  remaining: number;
  periodStart: string;
  periodEnd: string;
}

export interface OcrQuota {
  scanDate: string;
  daily: OcrQuotaWindow;
  weekly: OcrQuotaWindow;
  monthly: OcrQuotaWindow;
  /** Daily values kept for backward compatibility. */
  used: number;
  limit: number;
  remaining: number;
  unlimited?: boolean;
}

export interface OcrResult {
  merchant: string;
  date: string;
  items: OcrItem[];
  subtotal?: number;
  discount?: number;
  total: number;
  currency?: string;
  confidence: number;
  realConfidence: "high" | "medium" | "low";
  itemCountReported?: number;
  validation?: OcrValidation;
  imageUrl?: string;
  quota?: OcrQuota;
}

export async function processReceiptOCR(
  imageBlob: Blob,
  authToken: string,
): Promise<OcrResult> {
  const ext =
    imageBlob.type === "application/pdf"
      ? "pdf"
      : imageBlob.type === "image/png"
        ? "png"
        : imageBlob.type === "image/webp"
          ? "webp"
          : "jpg";
  const formData = new FormData();
  formData.append("file", imageBlob, `receipt.${ext}`);

  const deviceId = await getDeviceId();

  const response = await fetch("/api/finance/files/ocr", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${authToken}`,
      "X-Trakll-Device-Id": deviceId,
    },
    body: formData,
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: "OCR failed" }));
    throw new Error(
      (err as { error?: string }).error ?? "OCR processing failed",
    );
  }

  return response.json() as Promise<OcrResult>;
}

export async function fetchOcrQuota(
  authToken: string,
): Promise<OcrQuota & { configured: boolean }> {
  const deviceId = await getDeviceId();
  const response = await fetch("/api/finance/files/ocr/quota", {
    headers: {
      Authorization: `Bearer ${authToken}`,
      "X-Trakll-Device-Id": deviceId,
    },
  });
  if (!response.ok) {
    const empty: OcrQuotaWindow = {
      used: 0,
      limit: 0,
      remaining: 0,
      periodStart: "",
      periodEnd: "",
    };
    return {
      scanDate: "",
      daily: { ...empty, limit: 8, remaining: 8 },
      weekly: { ...empty, limit: 30, remaining: 30 },
      monthly: { ...empty, limit: 60, remaining: 60 },
      used: 0,
      limit: 8,
      remaining: 8,
      configured: false,
      unlimited: false,
    };
  }
  return response.json() as Promise<OcrQuota & { configured: boolean }>;
}
