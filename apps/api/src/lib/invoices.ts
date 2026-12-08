// Invoice helpers — number sequencing and line-item math. See docs/specs/invoice-builder.md.

export function nextInvoiceNumber(lastNumber: string | undefined): string {
  const next = lastNumber ? parseInt(lastNumber, 10) + 1 : 1;
  return String(next).padStart(6, "0");
}

/** Next padded number after the owner's numeric max (not latest-by-date). */
export function nextInvoiceNumberAfterMax(
  maxNumeric: number | null | undefined,
): string {
  return nextInvoiceNumber(
    maxNumeric != null ? String(maxNumeric) : undefined,
  );
}

/** True when a D1/SQLite write failed on invoices_owner_number_uniq. */
export function isInvoiceNumberUniqueViolation(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return (
    message.includes("UNIQUE constraint failed") &&
    (message.includes("invoices_owner_number_uniq") ||
      message.includes("invoices.owner_user_id, invoices.number"))
  );
}
