// Shared primitive conventions. See docs/02-data-model.md and docs/04-conventions.md.
// Money is always integer minor units (cents). Instants are epoch milliseconds (UTC).

export type Cents = number; // integer
export type EpochMs = number; // integer

export const CURRENCIES = ["USD", "EUR", "COP", "ARS", "MXN", "GBP"] as const;
export type Currency = (typeof CURRENCIES)[number];

export const INVOICE_STATUSES = ["draft", "sent", "paid", "cancelled"] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];
// "overdue" is derived (status === "sent" && dueDate < now), never stored.

export interface ApiError {
  error: { code: string; message: string };
}
