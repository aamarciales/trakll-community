import { z } from "zod";
import { FINANCE_CURRENCY_CODES } from "../finance-currencies";

const cents = z.number().int().min(0).max(1_000_000_000_000);
const id = z.number().int().positive();
export const distributeTitheSchema = z
  .object({
    transactionId: id,
    expectedAllocatedCents: cents,
    allocations: z
      .array(
        z.object({ commitmentId: id, amountCents: cents.refine((n) => n > 0) }),
      )
      .min(1)
      .max(100),
  })
  .superRefine((value, ctx) => {
    if (
      new Set(value.allocations.map((a) => a.commitmentId)).size !==
      value.allocations.length
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["allocations"],
        message: "Duplicate commitments",
      });
    }
  });
export type DistributeTitheInput = z.infer<typeof distributeTitheSchema>;

export const registerTithePaymentSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  amountCents: cents.refine((n) => n > 0),
  currency: z.enum(FINANCE_CURRENCY_CODES),
  trm: z.number().finite().positive(),
  destination: z.string().trim().min(1).max(200),
  notes: z.string().max(2000).optional(),
});
export type RegisterTithePaymentInput = z.infer<
  typeof registerTithePaymentSchema
>;

export const titheFundingSchema = z.object({
  transactionId: id,
  date: z.string(),
  concept: z.string(),
  currency: z.string(),
  amountCents: cents,
  amountUsdCents: cents,
  allocatedCents: cents,
  availableCents: cents,
  allocatedUsdCents: cents,
});
export type TitheFunding = z.infer<typeof titheFundingSchema>;

export const tithePaymentSchema = z.object({
  id,
  date: z.string(),
  amountUsd: z.number(),
  amountCop: z.number().nullable(),
  currency: z.string().nullable(),
  paidTo: z.string(),
  transactionConcept: z.string().nullable(),
  transactionId: id.nullable(),
  notes: z.string().nullable(),
  attachmentUrl: z.string().nullable(),
  createdAt: z.string(),
  type: z.string(),
  allocations: z.array(
    z.object({
      commitmentId: id,
      date: z.string(),
      concept: z.string(),
      amountUsdCents: cents,
      amountCents: cents.nullable(),
    }),
  ),
});
export type TithePayment = z.infer<typeof tithePaymentSchema>;

/** Finance keeps decimal amounts at storage boundaries; allocations use cents. */
export function titheCents(amount: number): number {
  return Math.round(amount * 100);
}

/** Integer-ratio conversion avoids floating products and preserves rounded totals. */
export function convertTitheCents(
  amount: number,
  toTotal: number,
  fromTotal: number,
): number {
  if (fromTotal <= 0) return 0;
  return Number(
    (BigInt(amount) * BigInt(toTotal) + BigInt(Math.floor(fromTotal / 2))) /
      BigInt(fromTotal),
  );
}

/** Convert cumulative boundaries so splitting a payment cannot manufacture rounding cents. */
export function titheAllocationUsdCents(
  amounts: number[],
  originalTotal: number,
  usdTotal: number,
  usedOriginal = 0,
  usedUsd = 0,
): number[] {
  let cumulative = usedOriginal;
  let previousUsd = usedUsd;
  return amounts.map((amount) => {
    cumulative += amount;
    const nextUsd = convertTitheCents(cumulative, usdTotal, originalTotal);
    const allocation = nextUsd - previousUsd;
    previousUsd = nextUsd;
    return allocation;
  });
}

export const tithePaymentDetailSchema = z.object({
  payment: tithePaymentSchema,
  transaction: z
    .object({
      id,
      date: z.string(),
      concept: z.string(),
      amountCents: cents,
      currency: z.string(),
      amountUsdCents: cents,
      trm: z.number(),
      accountName: z.string().nullable(),
      categoryName: z.string().nullable(),
      notes: z.string().nullable(),
    })
    .nullable(),
  funding: titheFundingSchema.nullable(),
  attachments: z.array(z.string()),
  commitments: z.array(
    z.object({
      id,
      date: z.string(),
      concept: z.string(),
      incomeTransactionId: id.nullable(),
      incomeAmountCents: cents,
      incomeCurrency: z.string(),
      tithePercent: z.number(),
      offeringPercent: z.number(),
      totalUsdCents: cents,
      paidUsdCents: cents,
      remainingUsdCents: cents,
      allocatedUsdCents: cents,
      allocatedOriginalCents: cents.nullable(),
      status: z.enum(["pending", "partial", "paid"]),
      attachments: z.array(z.string()),
    }),
  ),
});
export type TithePaymentDetail = z.infer<typeof tithePaymentDetailSchema>;

export const settleTitheSchema = z
  .object({
    transactionId: id,
    expectedAmountCents: cents.refine((n) => n > 0),
    expectedCurrency: z.string().min(1).max(3),
    commitments: z
      .array(
        z.object({
          commitmentId: id,
          expectedRemainingUsdCents: cents.refine((n) => n > 0),
        }),
      )
      .min(1)
      .max(100),
  })
  .superRefine((value, ctx) => {
    if (
      new Set(value.commitments.map((c) => c.commitmentId)).size !==
      value.commitments.length
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["commitments"],
        message: "Duplicate commitments",
      });
    }
  });
export type SettleTitheInput = z.infer<typeof settleTitheSchema>;
