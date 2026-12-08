import { z } from "zod";
import { FINANCE_CURRENCY_CODES } from "../finance-currencies";

const currencySchema = z.enum(FINANCE_CURRENCY_CODES);
const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return (
      Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    );
  }, "Invalid calendar date");

export const financeBalanceCheckpointSchema = z.object({
  balanceCents: z
    .number()
    .int()
    .min(-Number.MAX_SAFE_INTEGER)
    .max(Number.MAX_SAFE_INTEGER),
  asOfDate: isoDateSchema,
  mode: z.enum(["current", "closing"]).optional(),
  throughTransactionId: z.number().int().nonnegative().optional(),
  excludedTransactionIds: z.array(z.number().int().positive()).optional(),
});
export const financeBalanceConfirmationSchema =
  financeBalanceCheckpointSchema.pick({
    balanceCents: true,
    asOfDate: true,
    mode: true,
  });
export type FinanceBalanceCheckpoint = z.infer<
  typeof financeBalanceCheckpointSchema
>;

export const financeFlowDirectionSchema = z.enum(["inflow", "outflow"]);
export const financeReconciliationStatusSchema = z.enum([
  "unreconciled",
  "reconciled",
  "duplicate",
  "ignored",
]);
export const financeStatementStatusSchema = z.enum([
  "draft",
  "imported",
  "reconciled",
]);

export const financeAccountCreateSchema = z.object({
  id: z.string().min(1).max(100).optional(),
  name: z.string().trim().min(1).max(120),
  institution: z.string().trim().max(120).nullable().optional(),
  country: z.string().trim().min(2).max(2).nullable().optional(),
  currency: currencySchema,
  openingBalance: z.number().finite(),
  openingBalanceDate: isoDateSchema,
});

export const financeAccountUpdateSchema = financeAccountCreateSchema
  .omit({ id: true })
  .partial()
  .extend({ archived: z.boolean().optional() });

export const financeStatementRowSchema = z.object({
  rowId: z.string().min(1).max(120),
  date: isoDateSchema,
  concept: z.string().trim().min(1).max(500),
  signedAmount: z
    .number()
    .finite()
    .refine((value) => value !== 0),
  currency: currencySchema,
  categoryId: z.number().int().positive(),
  trm: z.number().finite().positive(),
  amountInBase: z.number().finite().nonnegative(),
  amountInSecondary: z.number().finite().nonnegative(),
  secondaryCurrency: currencySchema.optional(),
  externalReference: z.string().trim().max(200).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  suggestedType: z
    .enum(["income", "expense", "debt_payment", "transfer"])
    .optional(),
  titheExemption: z
    .enum(["exempt", "already_tithed", "loan_proceeds"])
    .nullable()
    .optional(),
});

export const financeStatementPreviewSchema = z
  .object({
    accountId: z.string().min(1).max(100),
    institution: z.string().trim().max(120).nullable().optional(),
    fileName: z.string().trim().min(1).max(255),
    fileUrl: z.string().trim().max(1000).nullable().optional(),
    periodStart: isoDateSchema,
    periodEnd: isoDateSchema,
    openingBalance: z.number().finite(),
    closingBalance: z.number().finite(),
    rows: z.array(financeStatementRowSchema).min(1).max(5000),
  })
  .refine((value) => value.periodEnd >= value.periodStart, {
    message: "periodEnd must be on or after periodStart",
    path: ["periodEnd"],
  })
  .refine(
    (value) =>
      new Set(value.rows.map((row) => row.rowId)).size === value.rows.length,
    {
      message: "Statement row identifiers must be unique",
      path: ["rows"],
    },
  )
  .refine(
    (value) =>
      value.rows.every(
        (row) => row.date >= value.periodStart && row.date <= value.periodEnd,
      ),
    {
      message: "Statement rows must fall within the selected period",
      path: ["rows"],
    },
  );

export const financeStatementDecisionSchema = z
  .object({
    rowId: z.string().min(1).max(120),
    action: z.enum(["import", "match", "skip"]),
    transactionId: z.number().int().positive().optional(),
  })
  .refine(
    (value) => (value.action === "match") === (value.transactionId != null),
    {
      message: "Only match decisions require a transactionId",
      path: ["transactionId"],
    },
  );

export const financeStatementCommitSchema = z
  .object({
    rowIds: z.array(z.string().min(1).max(120)).min(1).max(5000).optional(),
    decisions: z.array(financeStatementDecisionSchema).max(5000).optional(),
  })
  .refine(
    (value) =>
      new Set(value.decisions?.map((row) => row.rowId)).size ===
      (value.decisions?.length ?? 0),
    {
      message: "Row decisions must be unique",
      path: ["decisions"],
    },
  );

export const financeStatementCandidateSchema = z.object({
  id: z.number().int().positive(),
  date: isoDateSchema,
  concept: z.string(),
  signedAmount: z.number().finite(),
  currency: currencySchema,
  accountId: z.string().nullable(),
});
export const financePreparedStatementRowSchema =
  financeStatementRowSchema.extend({
    fingerprint: z.string(),
    flowDirection: financeFlowDirectionSchema,
    duplicateTransactionId: z.number().int().nullable(),
    transferCandidateId: z.number().int().nullable(),
    transferConfidence: z.number().nullable(),
    matchedTransactionId: z.number().int().positive().nullable().optional(),
    matchCandidates: z.array(financeStatementCandidateSchema).optional(),
  });
export type FinancePreparedStatementRow = z.infer<
  typeof financePreparedStatementRowSchema
>;
export type FinanceStatementDecision = z.infer<
  typeof financeStatementDecisionSchema
>;

export const financeTransactionReconciliationSchema = z.object({
  status: financeReconciliationStatusSchema,
});

export const financeTransferMatchCreateSchema = z
  .object({
    sourceTransactionId: z.number().int().positive(),
    destinationTransactionId: z.number().int().positive(),
  })
  .refine(
    (value) => value.sourceTransactionId !== value.destinationTransactionId,
    {
      message: "Transfer legs must be different transactions",
      path: ["destinationTransactionId"],
    },
  );

export const financeTransferMatchUpdateSchema = z.object({
  status: z.enum(["confirmed", "rejected"]),
});

export type FinanceFlowDirection = z.infer<typeof financeFlowDirectionSchema>;
export type FinanceReconciliationStatus = z.infer<
  typeof financeReconciliationStatusSchema
>;
export type FinanceStatementStatus = z.infer<
  typeof financeStatementStatusSchema
>;
export type FinanceAccountCreate = z.infer<typeof financeAccountCreateSchema>;
export type FinanceAccountUpdate = z.infer<typeof financeAccountUpdateSchema>;
export type FinanceStatementRow = z.infer<typeof financeStatementRowSchema>;
export type FinanceStatementPreview = z.infer<
  typeof financeStatementPreviewSchema
>;
export type FinanceStatementCommit = z.infer<
  typeof financeStatementCommitSchema
>;
