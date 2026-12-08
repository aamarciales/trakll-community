import { z } from "zod";
import { FINANCE_CURRENCY_CODES } from "../finance-currencies";

const financeCurrencySchema = z.enum(FINANCE_CURRENCY_CODES);

export const connectionInviteSchema = z.object({
  email: z.string().email().max(320),
});

export const connectionSchema = z.object({
  id: z.number().int(),
  fromUserId: z.string(),
  toUserId: z.string().nullable(),
  inviteEmail: z.string(),
  status: z.enum(["pending", "accepted", "declined"]),
  createdAt: z.string(),
  updatedAt: z.string(),
  /** Display label for list UI (peer name or email). */
  displayName: z.string(),
  direction: z.enum(["outgoing", "incoming", "connected"]),
});

export const sharedCommitmentMemberInputSchema = z.object({
  userId: z.string().min(1),
  shareAmount: z.number().positive(),
});

export const sharedCommitmentCreateSchema = z
  .object({
    title: z.string().min(1).max(200),
    dueDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    totalAmount: z.number().positive(),
    currency: financeCurrencySchema,
    notes: z.string().max(2000).optional(),
    members: z.array(sharedCommitmentMemberInputSchema).min(2),
    trm: z.number().positive().optional(),
    amountInBase: z.number().nonnegative(),
    amountInSecondary: z.number().nonnegative(),
    secondaryCurrency: financeCurrencySchema.optional(),
  })
  .superRefine((data, ctx) => {
    const sum = data.members.reduce((acc, m) => acc + m.shareAmount, 0);
    if (Math.abs(sum - data.totalAmount) > 0.01) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Member shares must sum to totalAmount",
        path: ["totalAmount"],
      });
    }
  });

export const sharedCommitmentMemberSchema = z.object({
  id: z.number().int(),
  commitmentId: z.number().int(),
  userId: z.string(),
  shareAmount: z.number(),
  contributedAt: z.string().nullable(),
  expenseTransactionId: z.number().int().nullable(),
  createdAt: z.string(),
  displayName: z.string().optional(),
});

export const sharedCommitmentSchema = z.object({
  id: z.number().int(),
  createdByUserId: z.string(),
  title: z.string(),
  dueDate: z.string().nullable(),
  totalAmount: z.number(),
  currency: financeCurrencySchema,
  notes: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  members: z.array(sharedCommitmentMemberSchema),
});

export type ConnectionInvite = z.infer<typeof connectionInviteSchema>;
export type Connection = z.infer<typeof connectionSchema>;
export type SharedCommitmentCreate = z.infer<typeof sharedCommitmentCreateSchema>;
export type SharedCommitment = z.infer<typeof sharedCommitmentSchema>;

export const sharedCommitmentContributeSchema = z.object({
  categoryId: z.number().int().positive(),
});
export type SharedCommitmentContribute = z.infer<
  typeof sharedCommitmentContributeSchema
>;
