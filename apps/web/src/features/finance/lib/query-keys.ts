// Central React Query keys for Finance — counterpart of Trak's
// src/lib/query-keys.ts. Every key is prefixed with "finance" so the shared
// QueryClient cannot serve Track invoices/settings to Finance (or the reverse).
// That collision threw RangeError: Invalid time value when switching suites.
export const financeKeys = {
  transactions: ["finance", "transactions"] as const,
  categories: ["finance", "categories"] as const,
  settings: ["finance", "settings"] as const,
  debts: ["finance", "debts"] as const,
  contacts: ["finance", "contacts"] as const,
  contactBalances: ["finance", "contact-balances"] as const,
  splits: ["finance", "splits"] as const,
  connections: ["finance", "connections"] as const,
  sharedCommitments: ["finance", "shared-commitments"] as const,
  goals: ["finance", "goals"] as const,
  invoices: ["finance", "invoices"] as const,
  invoiceItems: ["finance", "invoice-items"] as const,
  dashboard: ["finance", "dashboard"] as const,
  ocrQuota: ["finance", "ocr-quota"] as const,
  titheCommitments: ["finance", "tithe-commitments"] as const,
  tithePendingSummary: [
    "finance",
    "tithe-commitments",
    "pending-summary",
  ] as const,
  titheFunding: ["finance", "tithe-funding"] as const,
  tithePaymentDetail: (id: number) =>
    ["finance", "tithe-payments", id] as const,
  tithePayments: ["finance", "tithe-payments"] as const,
  forexEurUsd: ["finance", "forex-eur-usd"] as const,
  fxSecondary: (currency: string) =>
    ["finance", "fx-secondary", currency] as const,
  accounts: ["finance", "accounts"] as const,
  statementImports: ["finance", "statement-imports"] as const,
  reconciliation: ["finance", "reconciliation"] as const,
};
