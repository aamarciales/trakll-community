import type {
  FinanceBalanceCheckpoint,
  FinancePreparedStatementRow,
} from "@timeflow/shared";
export type Currency = import("@timeflow/shared").FinanceCurrencyCode;

export type TxType = "expense" | "income" | "debt_payment" | "transfer";

export type TitheExemption = "exempt" | "already_tithed" | "loan_proceeds";

export interface Transaction {
  id?: number;
  date: string;
  type: TxType;
  concept: string;
  categoryId: number;
  amount: number;
  /** Transaction magnitude expressed in the linked account's currency. */
  accountAmount?: number | null;
  currency: Currency;
  trm: number;
  amountInBase: number;
  amountInSecondary: number;
  /** Secondary (local) currency active when this row was saved; legacy rows omit → COP. */
  secondaryCurrency?: Currency;
  notes?: string;
  invoiceId?: number;
  attachments?: string[];
  isRecurring?: boolean;
  debtId?: number;
  capitalAmount?: number;
  interestAmount?: number;
  transferGroupId?: string;
  accountId?: string | null;
  statementImportId?: string;
  externalReference?: string;
  fingerprint?: string;
  reconciliationStatus?:
    | "unreconciled"
    | "reconciled"
    | "duplicate"
    | "ignored";
  flowDirection?: "inflow" | "outflow";
  /** When set, no tithe commitment is auto-generated for this income. */
  titheExemption?: TitheExemption | null;
  createdAt: string;
  updatedAt: string;
}

export interface FinanceAccount {
  id: string;
  name: string;
  institution?: string | null;
  country?: string | null;
  currency: Currency;
  openingBalance: number;
  openingBalanceDate: string;
  balanceCheckpoint?: FinanceBalanceCheckpoint | null;
  currentBalance: number;
  archivedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type PreparedStatementRow = FinancePreparedStatementRow;

export interface StatementImport {
  id: string;
  accountId: string;
  institution?: string | null;
  fileName: string;
  fileUrl?: string | null;
  periodStart: string;
  periodEnd: string;
  currency: Currency;
  openingBalance: number;
  closingBalance: number;
  calculatedClosingBalance: number;
  difference: number;
  status: "draft" | "imported" | "reconciled";
  previewRows: PreparedStatementRow[];
  rowCount: number;
  createdCount: number;
  duplicateCount: number;
  pendingCount: number;
  transactions?: Transaction[];
  createdAt: string;
  updatedAt: string;
}

export interface ReconciliationOverview {
  imports: StatementImport[];
  accounts: FinanceAccount[];
  pending: Array<
    Transaction & {
      transferCandidateId: number | null;
      transferConfidence: number | null;
    }
  >;
  matches: Array<{
    id: string;
    sourceTransactionId: number;
    destinationTransactionId: number;
    status: "suggested" | "confirmed" | "rejected";
    confidence: number;
  }>;
}

export interface Invoice {
  id?: number;
  transactionId: number;
  merchant: string;
  branch?: string;
  date: string;
  total: number;
  subtotal?: number;
  discount?: number;
  currency: Currency;
  trm: number;
  itemCount: number;
  ocrConfidence?: number;
  rawOcrData?: object;
  attachmentUrl?: string;
  createdAt: string;
}

export interface InvoiceItem {
  id?: number;
  invoiceId: number;
  name: string;
  quantity: number;
  unitPrice?: number;
  totalPrice: number;
  subCategory?: string;
  notes?: string;
}

export type CategoryType = "expense" | "income";

export interface Category {
  id?: number;
  name: string;
  color: string;
  icon: string;
  type: CategoryType;
  isSystem: boolean;
}

export interface Goal {
  id?: number;
  name: string;
  description?: string;
  iconKey: string;
  color: string;
  targetAmount: number;
  currentAmount: number;
  currency: Currency;
  monthlyContribution?: number;
  targetDate?: string;
  createdAt: string;
}

export type DebtType =
  | "credit_card"
  | "personal_loan"
  | "family_loan"
  | "mortgage"
  | "other";

export interface Debt {
  id?: number;
  name: string;
  creditor: string;
  type: DebtType;
  originalAmount: number;
  currentBalance: number;
  currency: Currency;
  interestRate: number;
  monthlyPayment: number;
  totalInstallments: number;
  paidInstallments: number;
  nextPaymentDate: string;
  isPaid?: boolean;
  notes?: string;
  createdAt: string;
}

export type CommitmentStatus = "pending" | "partial" | "paid" | "debt";

export interface TitheCommitment {
  id?: number;
  incomeTransactionId: number;
  date: string;
  incomeAmount: number;
  incomeCurrency: Currency;
  incomeTrm: number;
  incomeAmountBase: number;
  tithePercent: number;
  offeringPercent: number;
  titheAmount: number;
  offeringAmount: number;
  totalAmount: number;
  status: CommitmentStatus;
  createdAt: string;
}

export interface TRMRecord {
  date: string;
  rate: number;
  source: "banrep" | "manual" | "wise";
  fetchedAt: string;
}

export interface ForexRate {
  id?: number;
  pair: string;
  date: string;
  rate: number;
  source: "frankfurter" | "manual" | "wise";
  fetchedAt: string;
}

export interface ExchangeOperation {
  id?: number;
  date: string;
  fromCurrency: Currency;
  toCurrency: Currency;
  fromAmount: number;
  toAmount: number;
  effectiveRate: number;
  platform?: string;
  fees?: number;
  notes?: string;
}

export interface Setting<V = unknown> {
  key: string;
  value: V;
}

export interface TitheCategoryConfig {
  tithe: number;
  offering: number;
}

export interface TitheConfig {
  /** When false or omitted, tithe commitments and UI are hidden. */
  enabled: boolean;
  tithePercentByIncomeCategory: Record<number, TitheCategoryConfig>;
  defaultTithe: number;
  defaultOffering: number;
  destination: string;
}

export interface TaxProfile {
  residentStatus: "resident" | "non_resident";
  regime: "simple" | "ordinario" | "none";
  activityCode: string;
  isVATResponsible: boolean;
  validatedByAccountant: boolean;
}

export type OcrProvider = "openai" | "gemini" | "claude" | "tesseract" | "off";

export interface CapitalAccount {
  id: string;
  name: string;
  amount: number;
  currency: Currency;
}

export interface FinanceSettings {
  baseCurrency: Currency;
  secondaryCurrency: Currency;
  displayName: string;
  titheConfig: TitheConfig;
  taxProfile: TaxProfile;
  ocrProvider: OcrProvider;
  geminiApiKey?: string;
  openaiApiKey?: string;
  autoCategorize: boolean;
  monthlyTaxProvisionRate: number;
  availableCapitalAmount?: number;
  availableCapitalCurrency?: Currency;
  capitalAccounts?: CapitalAccount[];
  titheCarryoverUsd?: number;
  titheStartDate?: string;
  titheDebtUsd?: number;
  /** ISO country code preset (e.g. MX, CO) — sets secondaryCurrency when chosen. */
  countryCode?: string;
  /** Manual override: local currency units per 1 USD (for VES or when auto-fetch fails). */
  fxRateOverride?: number;
}
