import { z } from "zod";
import { FINANCE_CURRENCY_CODES } from "../finance-currencies";

const financeCurrencySchema = z.enum(FINANCE_CURRENCY_CODES);

export const financeContactCreateSchema = z.object({
  name: z.string().min(1).max(200),
  email: z.string().email().max(320).optional().or(z.literal("")),
  notes: z.string().max(2000).optional(),
});

export const financeContactUpdateSchema = financeContactCreateSchema.partial();

export const financeContactSchema = z.object({
  id: z.number().int(),
  userId: z.string(),
  name: z.string(),
  email: z.string().nullable(),
  notes: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const splitShareInputSchema = z.object({
  contactId: z.number().int().positive(),
  amount: z.number().positive(),
});

export const splitCreateSchema = z
  .object({
    title: z.string().min(1).max(200),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    totalAmount: z.number().positive(),
    myShare: z.number().nonnegative(),
    currency: financeCurrencySchema,
    trm: z.number().positive().optional(),
    amountInBase: z.number().nonnegative(),
    amountInSecondary: z.number().nonnegative(),
    secondaryCurrency: financeCurrencySchema.optional(),
    categoryId: z.number().int().positive(),
    notes: z.string().max(2000).optional(),
    shares: z.array(splitShareInputSchema).min(1),
  })
  .superRefine((data, ctx) => {
    const contactTotal = data.shares.reduce((sum, s) => sum + s.amount, 0);
    const sum = data.myShare + contactTotal;
    if (Math.abs(sum - data.totalAmount) > 0.01) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "myShare plus contact shares must equal totalAmount",
        path: ["totalAmount"],
      });
    }
  });

export const splitShareSchema = z.object({
  id: z.number().int(),
  splitId: z.number().int(),
  contactId: z.number().int(),
  amount: z.number(),
  currency: z.enum(FINANCE_CURRENCY_CODES),
  settledAt: z.string().nullable(),
  incomeTransactionId: z.number().int().nullable(),
  createdAt: z.string(),
});

export const splitSchema = z.object({
  id: z.number().int(),
  userId: z.string(),
  title: z.string(),
  date: z.string(),
  totalAmount: z.number(),
  currency: z.enum(FINANCE_CURRENCY_CODES),
  trm: z.number(),
  amountInBase: z.number(),
  amountInSecondary: z.number(),
  myShare: z.number(),
  expenseTransactionId: z.number().int().nullable(),
  notes: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const splitWithSharesSchema = splitSchema.extend({
  shares: z.array(
    splitShareSchema.extend({
      contactName: z.string(),
    }),
  ),
});

export const contactBalanceSchema = z.object({
  contactId: z.number().int(),
  contactName: z.string(),
  pendingAmount: z.number(),
  currency: z.enum(FINANCE_CURRENCY_CODES),
  pendingCount: z.number().int(),
});

export type FinanceContactCreate = z.infer<typeof financeContactCreateSchema>;
export type FinanceContactUpdate = z.infer<typeof financeContactUpdateSchema>;
export type FinanceContact = z.infer<typeof financeContactSchema>;
export type SplitCreate = z.infer<typeof splitCreateSchema>;
export type SplitWithShares = z.infer<typeof splitWithSharesSchema>;
export type ContactBalance = z.infer<typeof contactBalanceSchema>;
