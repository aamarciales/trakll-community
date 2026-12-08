import { drizzle } from "drizzle-orm/d1";
import {
  financeCategories,
  financeCommitmentPayments,
  financeDebts,
  financeGoals,
  financeInvoiceItems,
  financeInvoices,
  financeSettings,
  financeTitheCommitments,
  financeOcrScans,
  financeTithePayments,
  financeTransactions,
  financeContacts,
  financeSplits,
  financeSplitShares,
  financeConnections,
  financeSharedCommitments,
  financeSharedCommitmentMembers,
  financeAccounts,
  financeStatementImports,
  financeTransferMatches,
} from "./finance-schema";

/**
 * Patrimonio-compatible schema aliases so ported route handlers can use
 * `schema.categories`, `schema.transactions`, etc. with drizzle relational queries.
 */
export const financeSchema = {
  categories: financeCategories,
  transactions: financeTransactions,
  invoices: financeInvoices,
  invoiceItems: financeInvoiceItems,
  debts: financeDebts,
  tithePayments: financeTithePayments,
  titheCommitments: financeTitheCommitments,
  commitmentPayments: financeCommitmentPayments,
  settings: financeSettings,
  goals: financeGoals,
  ocrScans: financeOcrScans,
  contacts: financeContacts,
  splits: financeSplits,
  splitShares: financeSplitShares,
  connections: financeConnections,
  sharedCommitments: financeSharedCommitments,
  sharedCommitmentMembers: financeSharedCommitmentMembers,
  accounts: financeAccounts,
  statementImports: financeStatementImports,
  transferMatches: financeTransferMatches,
};

export function getFinanceDb(d1: D1Database) {
  return drizzle(d1, { schema: financeSchema });
}

export type FinanceDb = ReturnType<typeof getFinanceDb>;
