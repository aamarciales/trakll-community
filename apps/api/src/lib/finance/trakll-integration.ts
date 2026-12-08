import { z } from "zod";
import { FINANCE_CURRENCY_CODES } from "@timeflow/shared";
import { financeSchema, type FinanceDb } from "../../db/finance-db";
import { fetchExchangeRatesForUser } from "./fx-rates";
import { getEquivalentAmounts, type FinanceCurrency } from "./currency";
import { maybeCreateTitheCommitment } from "./tithe-transaction";

export const TRAKLL_EXTERNAL_REF_PREFIX = "trakll:invoice:";

export const trakllIncomeBodySchema = z.object({
  externalId: z.string().min(1),
  amount: z.number().positive(),
  currency: z.enum(FINANCE_CURRENCY_CODES),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  concept: z.string().min(1),
  clientName: z.string().optional(),
  invoiceNumber: z.string().optional(),
  issueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export type TrakllIncomeBody = z.infer<typeof trakllIncomeBodySchema>;

export function trakllExternalRef(externalId: string): string {
  return `${TRAKLL_EXTERNAL_REF_PREFIX}${externalId}`;
}

export async function resolveTrakllIncomeCategoryId(
  db: FinanceDb,
  userId: string,
): Promise<number | null> {
  const categorySetting = await db.query.settings.findFirst({
    where: (s, { eq, and }) =>
      and(eq(s.userId, userId), eq(s.key, "trakllIncomeCategoryId")),
  });

  const raw = categorySetting?.value;
  const configuredId =
    typeof raw === "number"
      ? raw
      : typeof raw === "string"
        ? parseInt(raw, 10)
        : typeof raw === "object" && raw != null && "id" in raw
          ? Number((raw as { id: unknown }).id)
          : NaN;

  if (Number.isFinite(configuredId) && configuredId > 0) {
    const cat = await db.query.categories.findFirst({
      where: (c, { eq, and }) =>
        and(eq(c.userId, userId), eq(c.id, configuredId), eq(c.type, "income")),
    });
    if (cat?.id) return cat.id;
  }

  const firstIncome = await db.query.categories.findFirst({
    where: (c, { eq, and }) => and(eq(c.userId, userId), eq(c.type, "income")),
    orderBy: (c, { asc }) => [asc(c.id)],
  });

  return firstIncome?.id ?? null;
}

export async function findExistingTrakllIncome(
  db: FinanceDb,
  userId: string,
  externalId: string,
) {
  const notes = trakllExternalRef(externalId);
  return db.query.transactions.findFirst({
    where: (t, { eq, and }) =>
      and(eq(t.userId, userId), eq(t.notes, notes), eq(t.type, "income")),
  });
}

export async function createTrakllIncomeTransaction(
  db: FinanceDb,
  userId: string,
  body: TrakllIncomeBody,
) {
  const categoryId = await resolveTrakllIncomeCategoryId(db, userId);
  if (!categoryId) {
    throw new Error("NO_INCOME_CATEGORY");
  }

  const rates = await fetchExchangeRatesForUser(db, userId);
  const currency = body.currency as FinanceCurrency;
  const { amountInBase, amountInSecondary } = getEquivalentAmounts(
    body.amount,
    currency,
    rates.secondaryCurrency,
    rates,
  );
  const trm = rates.trm;
  const now = new Date().toISOString();
  const notes = trakllExternalRef(body.externalId);

  const result = await db
    .insert(financeSchema.transactions)
    .values({
      userId,
      date: body.date,
      type: "income",
      concept: body.concept,
      categoryId,
      amount: body.amount,
      currency,
      trm,
      amountInBase,
      amountInSecondary,
      notes,
      isTitheCalculated: false,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  const tx = result[0];
  if (!tx?.id || amountInBase <= 0) return tx;

  await maybeCreateTitheCommitment(
    db,
    userId,
    {
      id: tx.id,
      date: body.date,
      amount: body.amount,
      currency,
      trm,
      amountInBase,
      categoryId,
    },
    null,
  );

  return tx;
}
