import type { InvoiceTaxSnapshot } from "../schemas/invoices";
import type { AppSettings } from "../schemas/settings";

type InvoiceTaxSettings = Pick<
  AppSettings,
  "taxesEnabled" | "vatPercent" | "irpfPercent"
>;

function parsePercent(value: string): number {
  const normalized = value.trim().replace(",", ".");
  if (!/^\d+(\.\d{1,8})?$/.test(normalized)) return 0;
  const percent = Number(normalized);
  return percent >= 0 && percent <= 100 ? percent : 0;
}

function taxAmountCents(subtotalCents: number, percent: number): number {
  // Eight decimal places cover the settings' ten-character percentage inputs;
  // integer multiplication avoids binary rounding at a half-cent boundary.
  const scaledPercent = BigInt(Math.round(percent * 100_000_000));
  const denominator = 10_000_000_000n;
  return Number(
    (BigInt(subtotalCents) * scaledPercent + denominator / 2n) / denominator,
  );
}

export function recalculateInvoiceTaxSnapshot(
  subtotalCents: number,
  snapshot: InvoiceTaxSnapshot,
): InvoiceTaxSnapshot {
  const vatPercent = snapshot.taxesEnabled ? snapshot.vatPercent : 0;
  const irpfPercent = snapshot.taxesEnabled ? snapshot.irpfPercent : 0;
  return {
    taxesEnabled: snapshot.taxesEnabled,
    vatPercent,
    vatCents: taxAmountCents(subtotalCents, vatPercent),
    irpfPercent,
    irpfCents: taxAmountCents(subtotalCents, irpfPercent),
  };
}

export function createInvoiceTaxSnapshot(
  subtotalCents: number,
  settings: InvoiceTaxSettings,
): InvoiceTaxSnapshot {
  return recalculateInvoiceTaxSnapshot(subtotalCents, {
    taxesEnabled: settings.taxesEnabled,
    vatPercent: parsePercent(settings.vatPercent),
    vatCents: 0,
    irpfPercent: parsePercent(settings.irpfPercent),
    irpfCents: 0,
  });
}

export function invoiceTotalCents(
  subtotalCents: number,
  snapshot: InvoiceTaxSnapshot | null,
): number {
  return subtotalCents + (snapshot?.vatCents ?? 0) - (snapshot?.irpfCents ?? 0);
}
