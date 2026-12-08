import { describe, expect, it } from "vitest";
import { createInvoiceTaxSnapshot, invoiceTotalCents } from "@timeflow/shared";
import { computeInvoiceTaxTotals } from "./invoice-display";

describe("computeInvoiceTaxTotals", () => {
  it("keeps the stored legacy total without inventing historical taxes", () => {
    const totals = computeInvoiceTaxTotals({
      subtotalCents: 10_000,
      totalCents: 12_000,
      taxSnapshot: null,
    });

    expect(totals).toEqual({
      taxesEnabled: false,
      baseCents: 10_000,
      vatPercent: 0,
      vatCents: 0,
      irpfPercent: 0,
      irpfCents: 0,
      totalCents: 12_000,
    });
  });

  it("displays saved tax amounts and total after current settings change", () => {
    const settings = {
      taxesEnabled: true,
      vatPercent: "19",
      irpfPercent: "4",
    };
    const taxSnapshot = createInvoiceTaxSnapshot(10_000, settings);
    const invoice = {
      subtotalCents: 10_000,
      totalCents: invoiceTotalCents(10_000, taxSnapshot),
      taxSnapshot,
    };
    settings.taxesEnabled = false;
    settings.vatPercent = "21";
    settings.irpfPercent = "0";

    const totals = computeInvoiceTaxTotals(invoice);

    expect(totals.taxesEnabled).toBe(true);
    expect(totals.vatCents).toBe(1_900);
    expect(totals.irpfCents).toBe(400);
    expect(totals.totalCents).toBe(11_500);
  });

  it("always uses the persisted total, including tax-free invoices", () => {
    const totals = computeInvoiceTaxTotals({
      subtotalCents: 10_000,
      totalCents: 10_000,
      taxSnapshot: createInvoiceTaxSnapshot(10_000, {
        taxesEnabled: false,
        vatPercent: "21",
        irpfPercent: "15",
      }),
    });

    expect(totals.taxesEnabled).toBe(false);
    expect(totals.totalCents).toBe(10_000);
  });
});
