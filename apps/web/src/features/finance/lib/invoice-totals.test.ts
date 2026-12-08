import { describe, expect, it } from "vitest";
import { resolveInvoiceTotals } from "./invoice-totals";

const items = [{ name: "Purchase", quantity: 1, unitPrice: 100 }];
const existing = {
  items: [{ ...items[0]!, totalPrice: 100, invoiceId: 1 }],
  subtotal: 100,
  discount: 10,
  total: 90,
};

describe("Finance invoice totals", () => {
  it("preserves an OCR discount when editing metadata", () => {
    expect(resolveInvoiceTotals({ items }, existing)).toEqual({
      subtotal: 100,
      discount: 10,
      total: 90,
    });
  });
  it("preserves separately recognized tax and fee totals", () => {
    expect(
      resolveInvoiceTotals(
        { items },
        { ...existing, subtotal: 84.03, discount: 0, total: 101 },
      ),
    ).toEqual({ subtotal: 84.03, discount: 0, total: 101 });
  });
  it("applies the existing discount to edited item amounts", () => {
    expect(
      resolveInvoiceTotals(
        { items: [{ ...items[0]!, unitPrice: 120 }] },
        existing,
      ),
    ).toEqual({ subtotal: 120, discount: 10, total: 110 });
  });
  it("accepts explicit recognized totals during import", () => {
    expect(
      resolveInvoiceTotals({ items, subtotal: 84.03, total: 101, discount: 0 }),
    ).toEqual({ subtotal: 84.03, discount: 0, total: 101 });
  });
  it("rounds summed decimal amounts once", () => {
    expect(
      resolveInvoiceTotals({
        items: [{ name: "Small", unitPrice: 0.1, quantity: 3 }],
      }).total,
    ).toBe(0.3);
  });
});
