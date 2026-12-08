export const OCR_PROMPT = `Eres un extractor de datos de recibos y facturas. Tu trabajo es leer la imagen o PDF y devolver JSON estructurado.

RESPONDE ÚNICAMENTE CON JSON (sin markdown, sin backticks, sin explicación):

{
  "merchant": "nombre del comercio o null",
  "date": "YYYY-MM-DD o null",
  "items": [
    {"description": "nombre del producto", "quantity": 1, "price": 0, "lineTotal": 0}
  ],
  "charges": [
    {"description": "impuesto bolsas / propina / recargo", "amount": 0}
  ],
  "subtotal": 0,
  "discount": 0,
  "total": 0,
  "currency": "COP",
  "itemCountReported": 0
}

REGLAS DE EXTRACCIÓN

1. ITEMS: extrae cada línea de producto con monto distinto de cero. Omite placeholders a $0.
2. quantity = cantidad. Si no aparece, asume 1.
3. lineTotal = monto cobrado de esa línea. En facturas electrónicas de Colombia usa "Valor Total" (incluye IVA), nunca "Precio Unitario" ni "Base".
4. price = lineTotal / quantity.
5. subtotal = suma de los lineTotal extraídos. NO copies el campo "SubTotal" del documento si ese valor es la base antes de IVA.
6. discount = descuentos (positivo). Si no hay, 0.
7. total = "Total a Pagar" / "Total Factura" / monto cobrado. No uses el SubTotal.
8. itemCountReported = número de líneas de producto con monto > 0.
9. charges: cargos del bloque de totales que NO están en la tabla de productos y NO son IVA ya incluido en Valor Total. Ejemplos: impuesto al consumo de bolsas ("Bolsas"), ICO, propina, recargo, cargo. El IVA (19%, 5%, etc.) NO va en charges si ya está dentro de Valor Total.
10. Objetivo: sum(items.lineTotal) + sum(charges.amount) - discount ≈ total.

FORMATO NUMÉRICO LATAM

En muchos países el punto es separador de MILES y la coma es decimal.
Todos los montos en el JSON deben reflejar la moneda original del recibo.

MONEDA

Detecta COP, MXN, USD, EUR, VES, etc. según símbolos y contexto del comercio.
Por defecto usa la moneda más probable del país del recibo.

VALIDACIÓN

No inventes productos para cuadrar. Si falta un cargo real (bolsas, propina), ponlo en charges.`

export type RealConfidence = "high" | "medium" | "low";

export type OcrProvider = "gemini" | "openai" | "claude";

interface OcrLineItem {
  description?: string;
  quantity?: number;
  price?: number;
  lineTotal?: number;
}

interface OcrCharge {
  description?: string;
  amount?: number;
}

export interface OcrParseResult {
  items?: OcrLineItem[];
  charges?: OcrCharge[];
  subtotal?: number;
  total?: number;
  discount?: number;
  itemCountReported?: number;
  realConfidence?: RealConfidence;
  validation?: Record<string, number | boolean>;
  imageUrl?: string;
  merchant?: string;
  date?: string;
  currency?: string;
  confidence?: number;
}

/** Small leftover vs paid total (bag tax, tip) — not a missing product line. */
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

function lineAmount(item: OcrLineItem): number {
  return Number(item.lineTotal) || 0;
}

function mergeChargesAndDropZeroes(result: OcrParseResult): OcrLineItem[] {
  const items = [...(result.items ?? [])];
  for (const charge of result.charges ?? []) {
    const amount = Number(charge.amount);
    if (!Number.isFinite(amount) || amount === 0) continue;
    items.push({
      description: charge.description?.trim() || "Cargo",
      quantity: 1,
      price: amount,
      lineTotal: amount,
    });
  }
  return items.filter((item) => lineAmount(item) !== 0);
}

function computeRealConfidence(
  totalDelta: number,
  total: number,
  itemCountMatch: boolean,
): RealConfidence {
  if (total === 0) return itemCountMatch ? "medium" : "low";
  if (totalDelta < 1 && itemCountMatch) return "high";
  if (totalDelta / Math.max(total, 1) < 0.02) return "medium";
  return "low";
}

export function validateOcrResult(result: OcrParseResult) {
  const items = mergeChargesAndDropZeroes(result);
  result.items = items;
  const discount = result.discount ?? 0;
  const total = result.total ?? 0;
  const itemCountReported = result.itemCountReported ?? items.length;

  const computedSubtotal = items.reduce((s, i) => s + lineAmount(i), 0);
  const totalDelta = Math.abs(computedSubtotal - discount - total);
  const itemCountMatch = !result.itemCountReported
    ? true
    : items.length === itemCountReported;

  const allZero =
    items.length > 0 && items.every((i) => !(i.lineTotal && i.lineTotal > 0));

  result.realConfidence = allZero
    ? "low"
    : computeRealConfidence(totalDelta, total, itemCountMatch);
  result.subtotal = computedSubtotal;
  result.discount ??= 0;
  result.itemCountReported = itemCountReported;
  result.validation = {
    computedSubtotal,
    subtotalDelta: totalDelta,
    subtotalDeltaPct:
      total > 0 ? totalDelta / total : computedSubtotal > 0 ? 1 : 0,
    totalCheck: totalDelta,
    itemCountMatch,
  };
}

export function resolveServerOcrProvider(env: Env): OcrProvider | null {
  if (env.GEMINI_API_KEY) return "gemini";
  if (env.OPENAI_API_KEY) return "openai";
  if (env.ANTHROPIC_API_KEY) return "claude";
  return null;
}

export async function runReceiptOcr(
  env: Env,
  file: File,
  base64: string,
): Promise<string> {
  const provider = resolveServerOcrProvider(env);
  if (!provider) {
    throw new Error("OCR_NOT_CONFIGURED");
  }

  const isPdf = file.type === "application/pdf";

  if (provider === "openai") {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        max_tokens: 4096,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "user",
            content: [
              isPdf
                ? {
                    type: "file",
                    file: {
                      filename: file.name || "receipt.pdf",
                      file_data: `data:${file.type};base64,${base64}`,
                    },
                  }
                : {
                    type: "image_url",
                    image_url: {
                      url: `data:${file.type};base64,${base64}`,
                      detail: "high",
                    },
                  },
              { type: "text", text: OCR_PROMPT },
            ],
          },
        ],
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      console.error("OpenAI OCR error:", response.status, err);
      throw new Error("OCR_PROVIDER_ERROR");
    }

    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = data.choices?.[0]?.message?.content ?? "";
    if (!text) throw new Error("OCR_EMPTY_RESULT");
    return text;
  }

  if (provider === "gemini") {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${env.GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { inline_data: { mime_type: file.type, data: base64 } },
                { text: OCR_PROMPT },
              ],
            },
          ],
          generationConfig: { temperature: 0.1, maxOutputTokens: 4096 },
        }),
      },
    );

    if (!response.ok) {
      const err = await response.text();
      console.error("Gemini OCR error:", response.status, err);
      throw new Error("OCR_PROVIDER_ERROR");
    }

    const data = (await response.json()) as {
      candidates?: {
        content?: { parts?: { text?: string }[] };
        finishReason?: string;
      }[];
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    if (!text) {
      if (data.candidates?.[0]?.finishReason === "SAFETY") {
        throw new Error("OCR_SAFETY_BLOCK");
      }
      throw new Error("OCR_EMPTY_RESULT");
    }
    return text;
  }

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": env.ANTHROPIC_API_KEY!,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 4096,
      messages: [
        {
          role: "user",
          content: [
            isPdf
              ? {
                  type: "document",
                  source: {
                    type: "base64",
                    media_type: "application/pdf",
                    data: base64,
                  },
                }
              : {
                  type: "image",
                  source: {
                    type: "base64",
                    media_type: file.type,
                    data: base64,
                  },
                },
            { type: "text", text: OCR_PROMPT },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    console.error("Claude OCR error:", await response.text());
    throw new Error("OCR_PROVIDER_ERROR");
  }

  const data = (await response.json()) as { content?: { text?: string }[] };
  const text = data.content?.[0]?.text ?? "";
  if (!text) throw new Error("OCR_EMPTY_RESULT");
  return text;
}

export function parseOcrJson(ocrText: string): OcrParseResult {
  const jsonMatch = ocrText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("OCR_PARSE_ERROR");
  return JSON.parse(jsonMatch[0]) as OcrParseResult;
}
