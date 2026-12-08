import { describe, expect, it } from "vitest";
import {
  ocrResidualCharge,
  validateOcrResult,
  type OcrParseResult,
} from "./ocr-processor";

/** SUPERMERCADOS MAS POR MENOS 024E01262526 — Valor Total includes IVA. */
const masPorMenosItems = [
  { description: "ALMOJABANA", quantity: 1, lineTotal: 3300 },
  { description: "BOLSA RECICLADA MXM * 1 UND", quantity: 1, lineTotal: 200 },
  { description: "BOLSAS", quantity: 1, lineTotal: 0 },
  { description: "CEREAL FLIPS CHOCOLATE* 400 GR", quantity: 1, lineTotal: 13450 },
  { description: "CHICLE TRIDENT BOTELLA FRESA *", quantity: 1, lineTotal: 7500 },
  { description: "LECHE MXM ENTERA*1100MLT", quantity: 2, lineTotal: 9900 },
  { description: "PASTILLAS VICK DROPS JENJIBRE*", quantity: 1, lineTotal: 9590 },
];

describe("validateOcrResult", () => {
  it("compares items to the paid total, not the pre-IVA SubTotal field", () => {
    const result: OcrParseResult = {
      items: masPorMenosItems,
      subtotal: 38874.79,
      discount: 0,
      total: 44013,
    };

    validateOcrResult(result);

    expect(result.subtotal).toBe(43940);
    expect(result.validation?.computedSubtotal).toBe(43940);
    expect(result.validation?.totalCheck).toBe(73);
    expect(result.validation?.subtotalDelta).toBe(73);
    expect(result.items).toHaveLength(6);
  });

  it("folds bag-tax charges into items so the paid total matches", () => {
    const result: OcrParseResult = {
      items: masPorMenosItems,
      charges: [{ description: "Bolsas", amount: 73 }],
      subtotal: 38874.79,
      total: 44013,
    };

    validateOcrResult(result);

    expect(result.subtotal).toBe(44013);
    expect(result.validation?.totalCheck).toBe(0);
    expect(result.realConfidence).toBe("high");
    expect(result.items?.some((i) => i.description === "Bolsas")).toBe(true);
  });
});

describe("ocrResidualCharge", () => {
  it("treats the bag tax as a residual, not a missing grocery line", () => {
    expect(ocrResidualCharge(43940, 0, 44013)).toBe(73);
    expect(ocrResidualCharge(43940, 0, 44013 + 13450)).toBeNull();
    expect(ocrResidualCharge(44013, 0, 44013)).toBeNull();
  });
});
