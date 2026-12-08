import type { InvoiceFormData, EnrichedInvoice } from "../hooks/useInvoices";

const round = (value: number) => Math.round(value * 100) / 100;

/** Preserve OCR's recognized adjustments when only invoice metadata changes. */
export function resolveInvoiceTotals(
  data: Pick<InvoiceFormData, "items" | "subtotal" | "discount" | "total">,
  existing?: Pick<EnrichedInvoice, "items" | "subtotal" | "discount" | "total">,
) {
  const itemsTotal = round(
    data.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0),
  );
  const previousItemsTotal = existing
    ? round(
        existing.items.reduce(
          (sum, item) =>
            sum +
            item.quantity *
              (item.unitPrice ?? item.totalPrice / Math.max(item.quantity, 1)),
          0,
        ),
      )
    : 0;
  const itemAmountsUnchanged =
    existing != null && itemsTotal === previousItemsTotal;
  const discount = data.discount ?? existing?.discount ?? 0;
  const subtotal =
    data.subtotal ??
    (itemAmountsUnchanged
      ? (existing.subtotal ?? previousItemsTotal)
      : itemsTotal);
  // OCR may recognize taxes/fees separately from item totals; keep that adjustment.
  const recognizedAdjustment = existing
    ? round(existing.total - previousItemsTotal + (existing.discount ?? 0))
    : 0;
  const total =
    data.total ??
    (itemAmountsUnchanged &&
    data.discount === undefined &&
    data.subtotal === undefined
      ? existing.total
      : round(Math.max(0, subtotal - discount + recognizedAdjustment)));
  return { subtotal, discount, total };
}
