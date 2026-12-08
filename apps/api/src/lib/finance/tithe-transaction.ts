import { eq } from "drizzle-orm";
import { isTitheFeatureEnabled } from "@timeflow/shared";
import { financeSchema, type FinanceDb } from "../../db/finance-db";
import {
  shouldGenerateTitheCommitment,
  type TitheExemption,
} from "./tithe-exemption";
import { computeTitheAmounts } from "./tithe-commitment";

const DEFAULT_TITHE_CONFIG = {
  enabled: false,
  defaultTithe: 10,
  defaultOffering: 10,
  destination: "Iglesia local",
  tithePercentByIncomeCategory: {},
};

function parseTitheConfig(value: unknown) {
  if (!value) return { ...DEFAULT_TITHE_CONFIG };
  if (typeof value === "string") {
    try {
      return { ...DEFAULT_TITHE_CONFIG, ...JSON.parse(value) };
    } catch {
      return { ...DEFAULT_TITHE_CONFIG };
    }
  }
  if (typeof value === "object") {
    return { ...DEFAULT_TITHE_CONFIG, ...(value as Record<string, unknown>) };
  }
  return { ...DEFAULT_TITHE_CONFIG };
}

async function loadTitheConfig(db: FinanceDb, userId: string) {
  const settingRow = await db.query.settings.findFirst({
    where: (s, { eq, and }) =>
      and(eq(s.key, "titheConfig"), eq(s.userId, userId)),
  });
  if (!settingRow?.value)
    return { config: { ...DEFAULT_TITHE_CONFIG }, persisted: false };
  return { config: parseTitheConfig(settingRow.value), persisted: true };
}

export async function maybeCreateTitheCommitment(
  db: FinanceDb,
  userId: string,
  tx: {
    id: number;
    date: string;
    amount: number;
    currency: string;
    trm: number;
    amountInBase: number;
    categoryId: number;
  },
  titheExemption: TitheExemption | null | undefined,
) {
  if (!shouldGenerateTitheCommitment(titheExemption)) {
    await db
      .update(financeSchema.transactions)
      .set({
        isTitheCalculated: false,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(financeSchema.transactions.id, tx.id));
    return;
  }

  if (tx.amountInBase <= 0) return;

  try {
    const { config, persisted } = await loadTitheConfig(db, userId);

    if (!persisted) {
      await db.insert(financeSchema.settings).values({
        key: "titheConfig",
        userId,
        value: config,
      });
    }

    if (!isTitheFeatureEnabled(config)) {
      return;
    }

    const { tithe, offering, tithePct, offeringPct } = computeTitheAmounts(
      tx.amountInBase,
      tx.categoryId,
      config,
    );

    if (tithe > 0 || offering > 0) {
      await db.insert(financeSchema.titheCommitments).values({
        userId,
        incomeTransactionId: tx.id,
        date: tx.date,
        incomeAmount: tx.amount,
        incomeCurrency: tx.currency as "COP" | "USD" | "EUR",
        incomeTrm: tx.trm,
        incomeAmountBase: tx.amountInBase,
        tithePercent: tithePct,
        offeringPercent: offeringPct,
        titheAmount: tithe,
        offeringAmount: offering,
        totalAmount: tithe + offering,
        status: "pending",
        createdAt: new Date().toISOString(),
      });

      await db
        .update(financeSchema.transactions)
        .set({
          isTitheCalculated: true,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(financeSchema.transactions.id, tx.id));
    }
  } catch {
    // Best-effort — income row is already persisted.
  }
}

export async function removePendingTitheCommitment(
  db: FinanceDb,
  userId: string,
  incomeTransactionId: number,
) {
  const commitment = await db.query.titheCommitments.findFirst({
    where: (tc, { eq, and }) =>
      and(
        eq(tc.incomeTransactionId, incomeTransactionId),
        eq(tc.userId, userId),
      ),
  });
  if (!commitment) return;

  const linkedPayments = await db.query.commitmentPayments.findMany({
    where: (cp, { eq }) => eq(cp.commitmentId, commitment.id),
  });
  if (linkedPayments.length > 0) return;

  await db
    .delete(financeSchema.titheCommitments)
    .where(eq(financeSchema.titheCommitments.id, commitment.id));
  await db
    .update(financeSchema.transactions)
    .set({
      isTitheCalculated: false,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(financeSchema.transactions.id, incomeTransactionId));
}

export async function syncTitheCommitmentForIncome(
  db: FinanceDb,
  userId: string,
  tx: {
    id: number;
    type: string;
    date: string;
    amount: number;
    currency: string;
    trm: number;
    amountInBase: number;
    categoryId: number;
  },
  titheExemption: TitheExemption | null | undefined,
) {
  if (tx.type !== "income") return;

  if (!shouldGenerateTitheCommitment(titheExemption)) {
    await removePendingTitheCommitment(db, userId, tx.id);
    return;
  }

  const { config } = await loadTitheConfig(db, userId);
  if (!isTitheFeatureEnabled(config)) {
    await removePendingTitheCommitment(db, userId, tx.id);
    return;
  }

  const commitment = await db.query.titheCommitments.findFirst({
    where: (tc, { eq, and }) =>
      and(eq(tc.incomeTransactionId, tx.id), eq(tc.userId, userId)),
  });

  if (commitment?.status === "paid") return;

  if (commitment) {
    const { tithePct, offeringPct, tithe, offering } = computeTitheAmounts(
      tx.amountInBase,
      tx.categoryId,
      config,
    );
    await db
      .update(financeSchema.titheCommitments)
      .set({
        tithePercent: tithePct,
        offeringPercent: offeringPct,
        titheAmount: tithe,
        offeringAmount: offering,
        totalAmount: tithe + offering,
        incomeAmount: tx.amount,
        incomeCurrency: tx.currency as "COP" | "USD" | "EUR",
        incomeTrm: tx.trm,
        incomeAmountBase: tx.amountInBase,
      })
      .where(eq(financeSchema.titheCommitments.id, commitment.id));
    return;
  }

  await maybeCreateTitheCommitment(db, userId, tx, titheExemption);
}
