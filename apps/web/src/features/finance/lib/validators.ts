import { z } from "zod";
import { FINANCE_CURRENCY_CODES } from "@timeflow/shared";
import type { TxType } from "@finance/types/domain";

const titheExemptionSchema = z
  .enum(["exempt", "already_tithed", "loan_proceeds"])
  .nullable()
  .optional();

export const VISIBLE_TYPES = ["expense", "income"] as const;
export const INTERNAL_TX_TYPES: TxType[] = [
  "expense",
  "income",
  "debt_payment",
  "transfer",
];

export const CURRENCIES = FINANCE_CURRENCY_CODES;

/** @deprecated Use finance.common.income / finance.common.expense via useT() */
export const VISIBLE_TYPE_LABELS: Record<string, string> = {
  expense: "Expense",
  income: "Income",
};

/** Given the category name and the visible type selected by the user, resolve the internal TxType. */
export function resolveInternalType(
  categoryName: string,
  visibleType: "expense" | "income",
): TxType {
  if (categoryName === "Transferencias" || categoryName === "Transfers")
    return "transfer";
  if (visibleType === "expense") {
    if (categoryName === "Deuda" || categoryName === "Debt")
      return "debt_payment";
  }
  return visibleType;
}

export type FinanceValidationMessages = {
  selectType: string;
  dateRequired: string;
  descriptionRequired: string;
  maxChars: string;
  selectCategory: string;
  amountRequired: string;
  mustBePositive: string;
  nameRequired: string;
  invalidHex: string;
  iconRequired: string;
};

export function createTxFormSchema(v: FinanceValidationMessages) {
  return z.object({
    type: z.enum(VISIBLE_TYPES, { message: v.selectType }),
    date: z.string().min(1, v.dateRequired),
    concept: z.string().min(1, v.descriptionRequired).max(200, v.maxChars),
    categoryId: z
      .number({ message: v.selectCategory })
      .positive(v.selectCategory),
    amount: z.number({ message: v.amountRequired }).positive(v.mustBePositive),
    currency: z.enum(CURRENCIES),
    trm: z.number({ message: v.mustBePositive }).positive(v.mustBePositive),
    notes: z.string().nullable().optional(),
    isRecurring: z.boolean().nullable().optional(),
    debtId: z.number().positive().nullable().optional(),
    capitalAmount: z.number().min(0).nullable().optional(),
    interestAmount: z.number().min(0).nullable().optional(),
    attachments: z.array(z.string()).nullable().optional(),
    accountId: z.string().nullable().optional(),
    actualAmount: z.number().positive(v.mustBePositive).nullable().optional(),
    titheExemption: titheExemptionSchema,
  });
}

export type TxFormValues = z.infer<ReturnType<typeof createTxFormSchema>>;

export function createCategoryFormSchema(v: FinanceValidationMessages) {
  return z.object({
    name: z.string().min(1, v.nameRequired).max(50),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/, v.invalidHex),
    icon: z.string().min(1, v.iconRequired),
    type: z.enum(["expense", "income"]),
  });
}

export type CategoryFormValues = z.infer<
  ReturnType<typeof createCategoryFormSchema>
>;
