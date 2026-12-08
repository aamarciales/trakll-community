const STORAGE_KEY = "trakll_device_id_v1";

/** Stable device fingerprint — persisted + browser signals (limits OCR per physical device). */
export async function getDeviceId(): Promise<string> {
  let stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) {
    stored = crypto.randomUUID();
    localStorage.setItem(STORAGE_KEY, stored);
  }

  const signals = [
    stored,
    navigator.userAgent,
    navigator.language,
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    String(screen.width),
    String(screen.height),
    String(screen.colorDepth),
  ].join("|");

  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(signals),
  );
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
