import { z } from "zod";
import { FINANCE_CURRENCY_CODES } from "../finance-currencies";
import { financeFlowDirectionSchema } from "./finance-reconciliation";

const financeTxTypeSchema = z.enum([
  "income",
  "expense",
  "debt_payment",
  "transfer",
]);

const financeCurrencySchema = z.enum(FINANCE_CURRENCY_CODES);

const titheExemptionSchema = z.enum([
  "exempt",
  "already_tithed",
  "loan_proceeds",
]);

const financeTransactionFields = {
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  type: financeTxTypeSchema,
  concept: z.string().min(1),
  categoryId: z.number().int().positive(),
  amount: z.number().positive(),
  currency: financeCurrencySchema,
  trm: z.number().positive().optional(),
  amountInBase: z.number().nonnegative(),
  amountInSecondary: z.number().nonnegative(),
  secondaryCurrency: financeCurrencySchema.optional(),
  notes: z.string().nullable().optional(),
  attachments: z.array(z.string()).nullable().optional(),
  invoiceId: z.number().int().positive().nullable().optional(),
  debtId: z.number().int().positive().nullable().optional(),
  isRecurring: z.boolean().optional(),
  capitalAmount: z.number().nonnegative().nullable().optional(),
  interestAmount: z.number().nonnegative().nullable().optional(),
  accountId: z.string().min(1).nullable().optional(),
  accountAmount: z.number().positive().nullable().optional(),
  flowDirection: financeFlowDirectionSchema.nullable().optional(),
  titheExemption: titheExemptionSchema.nullable().optional(),
};

export const financeTransactionCreateSchema = z.object(
  financeTransactionFields,
);

export const financeTransactionUpdateSchema =
  financeTransactionCreateSchema.partial();

export type FinanceTransactionCreate = z.infer<
  typeof financeTransactionCreateSchema
>;
export type FinanceTransactionUpdate = z.infer<
  typeof financeTransactionUpdateSchema
>;
