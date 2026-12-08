import {
  sqliteTable,
  text,
  real,
  integer,
  index,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

// Finance ("Patrimonio") tables, ported into the unified timeflow database.
//
// These come from a separate app with its own conventions and are kept as-is to
// make the one-time data migration a near-direct copy:
//   - integer autoincrement primary keys (not text ids like the Trak domain)
//   - money as `real` with multi-currency + TRM (not integer cents)
//   - ownership column `user_id` (the Trak domain uses `owner_user_id`)
// All tables are prefixed `finance_` so they never collide with Trak tables
// (notably both domains have an `invoices` concept).

import {
  FINANCE_CURRENCY_CODES,
  type FinanceBalanceCheckpoint,
} from "@timeflow/shared";

const currencyEnum = { enum: [...FINANCE_CURRENCY_CODES] } as const;

export const financeCategories = sqliteTable(
  "finance_categories",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: text("user_id").notNull(),
    name: text("name").notNull(),
    color: text("color").notNull(),
    icon: text("icon").notNull(),
    type: text("type", { enum: ["income", "expense"] }).notNull(),
    isSystem: integer("is_system", { mode: "boolean" }).default(false),
  },
  (t) => ({ userIdx: index("finance_categories_user_idx").on(t.userId) }),
);

export const financeAccounts = sqliteTable(
  "finance_accounts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    name: text("name").notNull(),
    institution: text("institution"),
    country: text("country"),
    currency: text("currency", currencyEnum).notNull(),
    openingBalance: real("opening_balance").notNull().default(0),
    openingBalanceDate: text("opening_balance_date").notNull(),
    balanceCheckpoint: text("balance_checkpoint", {
      mode: "json",
    }).$type<FinanceBalanceCheckpoint>(),
    archivedAt: text("archived_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => ({
    userIdx: index("finance_accounts_user_idx").on(t.userId),
  }),
);

export const financeStatementImports = sqliteTable(
  "finance_statement_imports",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    accountId: text("account_id").notNull(),
    institution: text("institution"),
    fileName: text("file_name").notNull(),
    fileUrl: text("file_url"),
    periodStart: text("period_start").notNull(),
    periodEnd: text("period_end").notNull(),
    currency: text("currency", currencyEnum).notNull(),
    openingBalance: real("opening_balance").notNull(),
    closingBalance: real("closing_balance").notNull(),
    calculatedClosingBalance: real("calculated_closing_balance").notNull(),
    difference: real("difference").notNull(),
    status: text("status", {
      enum: ["draft", "imported", "reconciled"],
    })
      .notNull()
      .default("draft"),
    previewRows: text("preview_rows", { mode: "json" })
      .$type<unknown[]>()
      .notNull(),
    rowCount: integer("row_count").notNull().default(0),
    createdCount: integer("created_count").notNull().default(0),
    duplicateCount: integer("duplicate_count").notNull().default(0),
    pendingCount: integer("pending_count").notNull().default(0),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => ({
    userIdx: index("finance_statement_imports_user_idx").on(t.userId),
    accountIdx: index("finance_statement_imports_account_idx").on(
      t.userId,
      t.accountId,
    ),
  }),
);

export const financeTransactions = sqliteTable(
  "finance_transactions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: text("user_id").notNull(),
    date: text("date").notNull(),
    type: text("type", {
      enum: ["income", "expense", "debt_payment", "transfer"],
    }).notNull(),
    concept: text("concept").notNull(),
    categoryId: integer("category_id").notNull(),
    amount: real("amount").notNull(),
    /** Movement amount expressed in the linked account's currency. */
    accountAmount: real("account_amount"),
    currency: text("currency", currencyEnum).notNull(),
    trm: real("trm").notNull(),
    amountInBase: real("amount_in_base").notNull(),
    amountInSecondary: real("amount_in_secondary").notNull(),
    /** Local currency used for amountInSecondary at save time (settings secondary_currency). */
    secondaryCurrency: text("secondary_currency", currencyEnum),
    notes: text("notes"),
    attachments: text("attachments", { mode: "json" }).$type<string[]>(),
    invoiceId: integer("invoice_id"),
    debtId: integer("debt_id"),
    isRecurring: integer("is_recurring", { mode: "boolean" }).default(false),
    capitalAmount: real("capital_amount"),
    interestAmount: real("interest_amount"),
    isTitheCalculated: integer("is_tithe_calculated", {
      mode: "boolean",
    }).default(false),
    titheExemption: text("tithe_exemption", {
      enum: ["exempt", "already_tithed", "loan_proceeds"],
    }),
    accountId: text("account_id"),
    statementImportId: text("statement_import_id"),
    externalReference: text("external_reference"),
    fingerprint: text("fingerprint"),
    reconciliationStatus: text("reconciliation_status", {
      enum: ["unreconciled", "reconciled", "duplicate", "ignored"],
    })
      .notNull()
      .default("unreconciled"),
    transferGroupId: text("transfer_group_id"),
    flowDirection: text("flow_direction", {
      enum: ["inflow", "outflow"],
    }),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => ({
    userIdx: index("finance_transactions_user_idx").on(t.userId),
    dateIdx: index("finance_transactions_date_idx").on(t.userId, t.date),
    statementIdx: index("finance_transactions_statement_idx").on(
      t.userId,
      t.statementImportId,
    ),
    transferGroupIdx: index("finance_transactions_transfer_group_idx").on(
      t.userId,
      t.transferGroupId,
    ),
    fingerprintIdx: uniqueIndex("finance_transactions_fingerprint_unique").on(
      t.userId,
      t.accountId,
      t.fingerprint,
    ),
  }),
);

export const financeTransferMatches = sqliteTable(
  "finance_transfer_matches",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    sourceTransactionId: integer("source_transaction_id").notNull(),
    destinationTransactionId: integer("destination_transaction_id").notNull(),
    status: text("status", {
      enum: ["suggested", "confirmed", "rejected"],
    })
      .notNull()
      .default("suggested"),
    confidence: real("confidence").notNull().default(1),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => ({
    userIdx: index("finance_transfer_matches_user_idx").on(t.userId),
    pairIdx: uniqueIndex("finance_transfer_matches_pair_unique").on(
      t.userId,
      t.sourceTransactionId,
      t.destinationTransactionId,
    ),
  }),
);

export const financeInvoices = sqliteTable(
  "finance_invoices",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: text("user_id").notNull(),
    transactionId: integer("transaction_id").notNull(),
    date: text("date").notNull(),
    merchant: text("merchant").notNull(),
    branch: text("branch"),
    total: real("total").notNull(),
    subtotal: real("subtotal"),
    discount: real("discount").default(0),
    currency: text("currency", currencyEnum).notNull(),
    trm: real("trm").notNull(),
    itemCount: integer("item_count").notNull(),
    invoiceNumber: text("invoice_number"),
    paymentMethod: text("payment_method"),
    location: text("location"),
    notes: text("notes"),
    attachmentUrl: text("attachment_url"),
    createdAt: text("created_at").notNull(),
  },
  (t) => ({ userIdx: index("finance_invoices_user_idx").on(t.userId) }),
);

export const financeInvoiceItems = sqliteTable(
  "finance_invoice_items",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    invoiceId: integer("invoice_id").notNull(),
    name: text("name").notNull(),
    quantity: real("quantity").notNull(),
    unitPrice: real("unit_price").notNull(),
    totalPrice: real("total_price").notNull(),
    subCategory: text("sub_category"),
    barcode: text("barcode"),
  },
  (t) => ({
    invoiceIdx: index("finance_invoice_items_invoice_idx").on(t.invoiceId),
  }),
);

export const financeDebts = sqliteTable(
  "finance_debts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: text("user_id").notNull(),
    name: text("name").notNull(),
    creditor: text("creditor").notNull(),
    type: text("type", {
      enum: [
        "credit_card",
        "personal_loan",
        "family_loan",
        "mortgage",
        "other",
      ],
    }).notNull(),
    originalAmount: real("original_amount").notNull(),
    currentBalance: real("current_balance").notNull(),
    currency: text("currency", currencyEnum).notNull(),
    interestRate: real("interest_rate"),
    monthlyPayment: real("monthly_payment"),
    totalInstallments: integer("total_installments"),
    paidInstallments: integer("paid_installments"),
    nextPaymentDate: text("next_payment_date"),
    notes: text("notes"),
    isPaid: integer("is_paid", { mode: "boolean" }).default(false),
    updatedAt: text("updated_at"),
    createdAt: text("created_at").notNull(),
  },
  (t) => ({ userIdx: index("finance_debts_user_idx").on(t.userId) }),
);

export const financeTithePayments = sqliteTable(
  "finance_tithe_payments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: text("user_id").notNull(),
    date: text("date").notNull(),
    amountUsd: real("amount_usd").notNull(),
    amountCop: real("amount_cop"),
    currency: text("currency", currencyEnum).default("USD"),
    paidTo: text("paid_to").notNull(),
    type: text("type", { enum: ["tithe", "offering", "both"] }).notNull(),
    notes: text("notes"),
    attachmentUrl: text("attachment_url"),
    transactionId: integer("transaction_id"),
    createdAt: text("created_at").notNull(),
  },
  (t) => ({ userIdx: index("finance_tithe_payments_user_idx").on(t.userId) }),
);

export const financeTitheCommitments = sqliteTable(
  "finance_tithe_commitments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: text("user_id").notNull(),
    incomeTransactionId: integer("income_transaction_id").notNull(),
    date: text("date").notNull(),
    incomeAmount: real("income_amount").notNull(),
    incomeCurrency: text("income_currency", currencyEnum).notNull(),
    incomeTrm: real("income_trm").notNull(),
    incomeAmountBase: real("income_amount_base").notNull(),
    tithePercent: real("tithe_percent").notNull(),
    offeringPercent: real("offering_percent").notNull(),
    titheAmount: real("tithe_amount").notNull(),
    offeringAmount: real("offering_amount").notNull(),
    totalAmount: real("total_amount").notNull(),
    status: text("status", { enum: ["pending", "partial", "paid", "debt"] })
      .notNull()
      .default("pending"),
    createdAt: text("created_at").notNull(),
  },
  (t) => ({
    userIdx: index("finance_tithe_commitments_user_idx").on(t.userId),
  }),
);

export const financeCommitmentPayments = sqliteTable(
  "finance_commitment_payments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    commitmentId: integer("commitment_id").notNull(),
    paymentId: integer("payment_id").notNull(),
    amountUsd: real("amount_usd").notNull(),
    amountOriginalCents: integer("amount_original_cents"),
    createdAt: text("created_at").notNull(),
  },
  (t) => ({
    commitmentIdx: index("finance_commitment_payments_commitment_idx").on(
      t.commitmentId,
    ),
  }),
);

export const financeSettings = sqliteTable(
  "finance_settings",
  {
    key: text("key").notNull(),
    userId: text("user_id").notNull(),
    value: text("value", { mode: "json" }),
  },
  (t) => ({ userIdx: index("finance_settings_user_idx").on(t.userId) }),
);

/** Daily OCR usage — keyed by device fingerprint to limit multi-account abuse. */
export const financeOcrScans = sqliteTable(
  "finance_ocr_scans",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    deviceId: text("device_id").notNull(),
    userId: text("user_id").notNull(),
    scanDate: text("scan_date").notNull(),
    scannedAt: text("scanned_at").notNull(),
  },
  (t) => ({
    deviceDateIdx: index("finance_ocr_scans_device_date_idx").on(
      t.deviceId,
      t.scanDate,
    ),
    userDateIdx: index("finance_ocr_scans_user_date_idx").on(
      t.userId,
      t.scanDate,
    ),
  }),
);

export const financeGoals = sqliteTable(
  "finance_goals",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: text("user_id").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    targetAmount: real("target_amount").notNull(),
    currentAmount: real("current_amount").default(0).notNull(),
    monthlyContribution: real("monthly_contribution"),
    targetDate: text("deadline"),
    currency: text("currency", currencyEnum).notNull(),
    color: text("color").notNull(),
    iconKey: text("icon").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => ({ userIdx: index("finance_goals_user_idx").on(t.userId) }),
);

/** Personal split contacts — phase 2 of shared commitments (no linked user yet). */
export const financeContacts = sqliteTable(
  "finance_contacts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: text("user_id").notNull(),
    name: text("name").notNull(),
    email: text("email"),
    notes: text("notes"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => ({ userIdx: index("finance_contacts_user_idx").on(t.userId) }),
);

/** Expense the user paid and split with contacts (ledger = myShare only). */
export const financeSplits = sqliteTable(
  "finance_splits",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: text("user_id").notNull(),
    title: text("title").notNull(),
    date: text("date").notNull(),
    totalAmount: real("total_amount").notNull(),
    currency: text("currency", currencyEnum).notNull(),
    trm: real("trm").notNull(),
    amountInBase: real("amount_in_base").notNull(),
    amountInSecondary: real("amount_in_secondary").notNull(),
    myShare: real("my_share").notNull(),
    expenseTransactionId: integer("expense_transaction_id"),
    notes: text("notes"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => ({
    userIdx: index("finance_splits_user_idx").on(t.userId),
    dateIdx: index("finance_splits_date_idx").on(t.userId, t.date),
  }),
);

export const financeSplitShares = sqliteTable(
  "finance_split_shares",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    splitId: integer("split_id").notNull(),
    contactId: integer("contact_id").notNull(),
    amount: real("amount").notNull(),
    currency: text("currency", currencyEnum).notNull(),
    settledAt: text("settled_at"),
    incomeTransactionId: integer("income_transaction_id"),
    createdAt: text("created_at").notNull(),
  },
  (t) => ({
    splitIdx: index("finance_split_shares_split_idx").on(t.splitId),
    contactIdx: index("finance_split_shares_contact_idx").on(t.contactId),
  }),
);

/** Invite / link between two trakll users (phase 3 shared commitments). */
export const financeConnections = sqliteTable(
  "finance_connections",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    fromUserId: text("from_user_id").notNull(),
    toUserId: text("to_user_id"),
    inviteEmail: text("invite_email").notNull(),
    status: text("status", {
      enum: ["pending", "accepted", "declined"],
    })
      .notNull()
      .default("pending"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => ({
    fromIdx: index("finance_connections_from_idx").on(t.fromUserId),
    toIdx: index("finance_connections_to_idx").on(t.toUserId),
    emailIdx: index("finance_connections_email_idx").on(t.inviteEmail),
  }),
);

export const financeSharedCommitments = sqliteTable(
  "finance_shared_commitments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    createdByUserId: text("created_by_user_id").notNull(),
    title: text("title").notNull(),
    dueDate: text("due_date"),
    totalAmount: real("total_amount").notNull(),
    currency: text("currency", currencyEnum).notNull(),
    trm: real("trm").notNull().default(1),
    amountInBase: real("amount_in_base").notNull().default(0),
    amountInSecondary: real("amount_in_secondary").notNull().default(0),
    secondaryCurrency: text("secondary_currency", currencyEnum),
    notes: text("notes"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => ({
    creatorIdx: index("finance_shared_commitments_creator_idx").on(
      t.createdByUserId,
    ),
  }),
);

export const financeSharedCommitmentMembers = sqliteTable(
  "finance_shared_commitment_members",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    commitmentId: integer("commitment_id").notNull(),
    userId: text("user_id").notNull(),
    shareAmount: real("share_amount").notNull(),
    contributedAt: text("contributed_at"),
    expenseTransactionId: integer("expense_transaction_id"),
    createdAt: text("created_at").notNull(),
  },
  (t) => ({
    commitmentIdx: index("finance_shared_commitment_members_commitment_idx").on(
      t.commitmentId,
    ),
    userIdx: index("finance_shared_commitment_members_user_idx").on(t.userId),
  }),
);
