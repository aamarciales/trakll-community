import { Buffer } from "node:buffer";
import { Hono } from "hono";
import { getFinanceDb } from "../../db/finance-db";
import {
  assertOcrQuota,
  getOcrDeviceQuota,
  isOcrUnlimitedAccount,
  ocrRateLimitMessage,
  OcrRateLimitError,
  parseDeviceId,
  recordOcrScan,
  type OcrDeviceQuota,
} from "../../lib/finance/ocr-rate-limit";
import {
  parseOcrJson,
  resolveServerOcrProvider,
  runReceiptOcr,
  validateOcrResult,
} from "../../lib/finance/ocr-processor";
import { requireAuth, type AuthVars } from "../../middleware/auth";
import { currentUserId } from "../../middleware/user-scope";

const files = new Hono<{ Bindings: Env; Variables: AuthVars }>();
files.use("*", requireAuth);

const DEVICE_ID_HEADER = "x-trakll-device-id";

function quotaJson(
  quota: OcrDeviceQuota,
  configured: boolean,
  unlimited: boolean,
) {
  return {
    ...quota,
    used: quota.daily.used,
    limit: quota.daily.limit,
    remaining: quota.daily.remaining,
    configured,
    unlimited,
  };
}

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/heic",
  "image/webp",
  "application/pdf",
  "text/csv",
  "application/csv",
  "text/plain",
]);

const MAX_SIZE = 10 * 1024 * 1024; // 10MB

// POST /api/finance/files/upload
files.post("/upload", async (c) => {
  const userId = currentUserId(c);

  const bucket = c.env.FILES;
  if (!bucket) return c.json({ error: "Storage not configured" }, 500);

  const formData = await c.req.formData();
  const file = formData.get("file") as File | null;
  if (!file) return c.json({ error: "No file provided" }, 400);

  if (!ALLOWED_TYPES.has(file.type)) {
    return c.json({ error: `Unsupported file type: ${file.type}` }, 400);
  }

  if (file.size > MAX_SIZE) {
    return c.json({ error: "File too large (max 10MB)" }, 400);
  }

  const ext = file.name.split(".").pop() || "bin";
  const key = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  await bucket.put(key, await file.arrayBuffer(), {
    httpMetadata: { contentType: file.type },
    customMetadata: {
      originalName: file.name,
      userId,
      uploadedAt: new Date().toISOString(),
    },
  });

  const url = `/api/finance/files/${key}`;

  return c.json({
    key,
    url,
    name: file.name,
    type: file.type,
    size: file.size,
  });
});

// GET /api/finance/files/ocr/quota — must be registered before /:key
files.get("/ocr/quota", async (c) => {
  const userId = currentUserId(c);
  const deviceId = parseDeviceId(c.req.header(DEVICE_ID_HEADER));
  if (!deviceId) {
    return c.json({ error: "Missing or invalid device id" }, 400);
  }

  const unlimited = isOcrUnlimitedAccount(userId, c.env.OCR_UNLIMITED_USER_ID);

  const db = getFinanceDb(c.env.DB);
  const quota = await getOcrDeviceQuota(db, deviceId);

  return c.json(
    quotaJson(quota, resolveServerOcrProvider(c.env) != null, unlimited),
  );
});

// POST /api/finance/files/ocr
files.post("/ocr", async (c) => {
  const userId = currentUserId(c);
  const deviceId = parseDeviceId(c.req.header(DEVICE_ID_HEADER));
  if (!deviceId) {
    return c.json({ error: "Missing or invalid device id" }, 400);
  }

  if (!resolveServerOcrProvider(c.env)) {
    return c.json({ error: "OCR is not configured on the server." }, 503);
  }

  const formData = await c.req.formData();
  const file = formData.get("file") as File | null;
  if (!file) return c.json({ error: "No file provided" }, 400);

  const isPdf = file.type === "application/pdf";
  if (!file.type.startsWith("image/") && !isPdf) {
    return c.json({ error: "Only images and PDFs are accepted for OCR" }, 400);
  }

  const db = getFinanceDb(c.env.DB);
  const unlimited = isOcrUnlimitedAccount(userId, c.env.OCR_UNLIMITED_USER_ID);

  try {
    await assertOcrQuota(db, deviceId, userId, { unlimited });
  } catch (err) {
    if (err instanceof OcrRateLimitError) {
      return c.json(
        {
          error: ocrRateLimitMessage(err.period),
          period: err.period,
          used: err.used,
          limit: err.limit,
        },
        429,
      );
    }
    throw err;
  }

  const arrayBuffer = await file.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString("base64");

  let ocrText: string;
  try {
    ocrText = await runReceiptOcr(c.env, file, base64);
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    if (code === "OCR_SAFETY_BLOCK") {
      return c.json(
        { error: "La imagen fue bloqueada por políticas de seguridad." },
        400,
      );
    }
    if (code === "OCR_EMPTY_RESULT" || code === "OCR_PARSE_ERROR") {
      return c.json(
        { error: "No se pudo leer el recibo. Intenta con otra foto." },
        500,
      );
    }
    return c.json(
      { error: "Error al procesar el recibo. Intenta más tarde." },
      500,
    );
  }

  let ocrResult;
  try {
    ocrResult = parseOcrJson(ocrText);
  } catch {
    return c.json(
      { error: "No se pudo interpretar la respuesta del OCR." },
      500,
    );
  }

  validateOcrResult(ocrResult);

  const bucket = c.env.FILES;
  if (bucket) {
    const ext = file.name.split(".").pop() || "jpg";
    const key = `${userId}/ocr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
    await bucket.put(key, arrayBuffer, {
      httpMetadata: { contentType: file.type },
      customMetadata: { originalName: file.name, userId },
    });
    ocrResult.imageUrl = `/api/finance/files/${key}`;
  }

  await recordOcrScan(db, deviceId, userId);

  const quota = await getOcrDeviceQuota(db, deviceId);
  return c.json({
    ...ocrResult,
    quota: quotaJson(quota, true, unlimited),
  });
});

async function canAccessFile(
  env: Env,
  userId: string,
  key: string,
): Promise<boolean> {
  if (key.startsWith(`${userId}/`)) return true;
  const db = getFinanceDb(env.DB);
  const ref = await db.query.invoices.findFirst({
    where: (i, { and, eq }) =>
      and(
        eq(i.userId, userId),
        eq(i.attachmentUrl, `/api/finance/files/${key}`),
      ),
  });
  return ref != null;
}

files.get("/:key{.+}", async (c) => {
  const userId = currentUserId(c);

  const bucket = c.env.FILES;
  if (!bucket) return c.json({ error: "Storage not configured" }, 500);

  const key = c.req.param("key");

  if (!(await canAccessFile(c.env, userId, key))) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const object = await bucket.get(key);
  if (!object) return c.json({ error: "File not found" }, 404);

  const body = await object.arrayBuffer();
  const headers = new Headers();
  headers.set(
    "Content-Type",
    object.httpMetadata?.contentType ?? "application/octet-stream",
  );
  headers.set("Cache-Control", "private, max-age=3600");
  const safeName = (object.customMetadata?.originalName ?? key).replace(
    /[^\w.\- ]/g,
    "_",
  );
  headers.set("Content-Disposition", `inline; filename="${safeName}"`);

  return new Response(body, { headers });
});

files.delete("/:key{.+}", async (c) => {
  const userId = currentUserId(c);

  const bucket = c.env.FILES;
  if (!bucket) return c.json({ error: "Storage not configured" }, 500);

  const key = c.req.param("key");
  if (!(await canAccessFile(c.env, userId, key))) {
    return c.json({ error: "Forbidden" }, 403);
  }

  await bucket.delete(key);
  return c.json({ success: true });
});

export default files;
