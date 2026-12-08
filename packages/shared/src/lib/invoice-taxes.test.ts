import { describe, expect, it } from "vitest";
import {
  createInvoiceTaxSnapshot,
  invoiceTotalCents,
  recalculateInvoiceTaxSnapshot,
} from "./invoice-taxes";

describe("invoice tax snapshots", () => {
  it("stores both taxes and withholding in integer cents", () => {
    const snapshot = createInvoiceTaxSnapshot(10_000, {
      taxesEnabled: true,
      vatPercent: "19",
      irpfPercent: "4",
    });

    expect(snapshot).toEqual({
      taxesEnabled: true,
      vatPercent: 19,
      vatCents: 1_900,
      irpfPercent: 4,
      irpfCents: 400,
    });
    expect(invoiceTotalCents(10_000, snapshot)).toBe(11_500);
  });

  it("ignores retained percentage inputs when taxes are disabled", () => {
    const snapshot = createInvoiceTaxSnapshot(10_000, {
      taxesEnabled: false,
      vatPercent: "21",
      irpfPercent: "15",
    });

    expect(snapshot.vatCents).toBe(0);
    expect(snapshot.irpfCents).toBe(0);
    expect(invoiceTotalCents(10_000, snapshot)).toBe(10_000);
  });

  it("rounds fractional tax half-cents once and accepts decimal commas", () => {
    const snapshot = createInvoiceTaxSnapshot(1_005, {
      taxesEnabled: true,
      vatPercent: "10",
      irpfPercent: "2,5",
    });

    expect(snapshot.vatCents).toBe(101);
    expect(snapshot.irpfCents).toBe(25);
    expect(invoiceTotalCents(1_005, snapshot)).toBe(1_081);
  });

  it("keeps saved rates when draft lines change", () => {
    const original = createInvoiceTaxSnapshot(20_000, {
      taxesEnabled: true,
      vatPercent: "19",
      irpfPercent: "4",
    });
    const reduced = recalculateInvoiceTaxSnapshot(10_000, original);

    expect(reduced.vatPercent).toBe(19);
    expect(reduced.irpfPercent).toBe(4);
    expect(invoiceTotalCents(10_000, reduced)).toBe(11_500);
    expect(original.vatCents).toBe(3_800);
  });

  it.each(["Infinity", "21%", "-10", "101", "19abc"])(
    "does not create tax amounts from invalid legacy input %s",
    (vatPercent) => {
      const snapshot = createInvoiceTaxSnapshot(10_000, {
        taxesEnabled: true,
        vatPercent,
        irpfPercent: "0",
      });
      expect(snapshot.vatCents).toBe(0);
      expect(invoiceTotalCents(10_000, snapshot)).toBe(10_000);
    },
  );
});
