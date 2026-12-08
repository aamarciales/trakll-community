import type { InvoiceStatus } from "@timeflow/shared";

export function isInvoiceOverdue(
  status: InvoiceStatus,
  dueDate: number | null,
  now = Date.now(),
): boolean {
  return status === "sent" && dueDate != null && dueDate < now;
}

const ALLOWED: Record<InvoiceStatus, InvoiceStatus[]> = {
  draft: ["sent", "cancelled"],
  sent: ["paid", "cancelled"],
  paid: [],
  cancelled: [],
};

export function canTransition(from: InvoiceStatus, to: InvoiceStatus): boolean {
  if (from === to) return true;
  return ALLOWED[from].includes(to);
}

export function paidAtForStatus(
  status: InvoiceStatus,
  existingPaidAt: number | null,
  now: number,
): number | null {
  if (status === "paid") return existingPaidAt ?? now;
  return null;
}
