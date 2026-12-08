import type {
  FinanceStatementRow,
  FinancePreparedStatementRow,
  FinanceCurrencyCode,
} from "@timeflow/shared";
import {
  getMovementAmountInAccountCurrency,
  type AccountMovementLike,
} from "./account-balance";
export type PreparedStatementRow = FinancePreparedStatementRow;

export interface StatementExistingMovement extends AccountMovementLike {
  id: number;
  accountId: string | null;
  date: string;
  concept: string;
  type: string;
  flowDirection: "inflow" | "outflow" | null;
  reconciliationStatus: string;
  fingerprint: string | null;
  statementImportId: string | null;
  externalReference: string | null;
}

export function statementMatchKind(
  row: FinanceStatementRow,
  accountId: string,
  candidate: StatementExistingMovement,
): "exact" | "possible" | null {
  if (
    candidate.reconciliationStatus === "duplicate" ||
    candidate.reconciliationStatus === "ignored" ||
    (candidate.accountId != null && candidate.accountId !== accountId)
  )
    return null;
  const direction =
    candidate.flowDirection ??
    (candidate.type === "income"
      ? "inflow"
      : candidate.type === "transfer"
        ? null
        : "outflow");
  if (direction !== (row.signedAmount > 0 ? "inflow" : "outflow")) return null;
  // Unassigned cross-currency entries cannot establish which account amount to match.
  if (candidate.accountId == null && candidate.currency !== row.currency)
    return null;
  const amount = getMovementAmountInAccountCurrency(
    candidate,
    row.currency as FinanceCurrencyCode,
  );
  if (
    Math.abs(roundMoney(amount) - roundMoney(Math.abs(row.signedAmount))) >
    0.001
  )
    return null;
  const dayDistance =
    Math.abs(
      Date.parse(`${row.date}T00:00:00Z`) -
        Date.parse(`${candidate.date}T00:00:00Z`),
    ) / 86_400_000;
  if (!Number.isFinite(dayDistance) || dayDistance > 2) return null;
  const sameReference =
    !!row.externalReference &&
    !!candidate.externalReference &&
    normalizeStatementConcept(row.externalReference) ===
      normalizeStatementConcept(candidate.externalReference);
  const sameConcept =
    normalizeStatementConcept(row.concept) ===
    normalizeStatementConcept(candidate.concept);
  return candidate.accountId === accountId &&
    dayDistance === 0 &&
    (sameReference || sameConcept)
    ? "exact"
    : "possible";
}

export async function prepareStatementRows(
  rows: FinanceStatementRow[],
  accountId: string,
  existing: StatementExistingMovement[],
): Promise<PreparedStatementRow[]> {
  const baseFingerprints = await Promise.all(
    rows.map((row) => createStatementFingerprint({ ...row, accountId })),
  );
  const occurrences = new Map<string, number>();
  const usedMatches = new Set<number>();
  const seenFingerprints = new Set<string>();
  return rows.map((row, index) => {
    const base = baseFingerprints[index]!;
    const occurrence = (occurrences.get(base) ?? 0) + 1;
    occurrences.set(base, occurrence);
    // Repeated same-value purchases without a bank reference remain distinct.
    const fingerprint =
      row.externalReference || occurrence === 1
        ? base
        : `${base}:${occurrence}`;
    const duplicate = existing.find(
      (tx) => tx.accountId === accountId && tx.fingerprint === fingerprint,
    );
    const duplicateTransactionId =
      duplicate?.id ?? (seenFingerprints.has(fingerprint) ? -1 : null);
    seenFingerprints.add(fingerprint);
    if (duplicate) usedMatches.add(duplicate.id);
    const candidates = existing.filter(
      (tx) =>
        !usedMatches.has(tx.id) &&
        statementMatchKind(row, accountId, tx) != null,
    );
    const exact = candidates.filter(
      (tx) => statementMatchKind(row, accountId, tx) === "exact",
    );
    const matchedTransactionId =
      duplicateTransactionId == null && exact.length === 1
        ? exact[0]!.id
        : null;
    if (matchedTransactionId != null) usedMatches.add(matchedTransactionId);
    let bestTransfer: { id: number; confidence: number } | null = null;
    for (const tx of existing) {
      if (
        tx.reconciliationStatus === "duplicate" ||
        tx.reconciliationStatus === "ignored"
      )
        continue;
      const confidence = transferConfidence({
        rowDate: row.date,
        rowSignedAmount: row.signedAmount,
        rowCurrency: row.currency,
        rowAccountId: accountId,
        candidateDate: tx.date,
        candidateAmount: tx.amount,
        candidateCurrency: tx.currency,
        candidateAccountId: tx.accountId,
        candidateFlowDirection:
          tx.flowDirection ??
          (tx.type === "income"
            ? "inflow"
            : tx.type === "transfer"
              ? null
              : "outflow"),
      });
      if (
        confidence != null &&
        (!bestTransfer || confidence > bestTransfer.confidence)
      )
        bestTransfer = { id: tx.id, confidence };
    }
    return {
      ...row,
      fingerprint,
      flowDirection: row.signedAmount > 0 ? "inflow" : "outflow",
      duplicateTransactionId,
      matchedTransactionId,
      matchCandidates: candidates
        .slice(0, 20)
        .map((tx) => ({
          id: tx.id,
          date: tx.date,
          concept: tx.concept,
          signedAmount:
            (row.signedAmount > 0 ? 1 : -1) *
            getMovementAmountInAccountCurrency(tx, row.currency),
          currency: row.currency,
          accountId: tx.accountId,
        })),
      transferCandidateId: bestTransfer?.id ?? null,
      transferConfidence: bestTransfer?.confidence ?? null,
    };
  });
}

export function normalizeStatementConcept(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("es");
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateStatementClosingBalance(
  openingBalance: number,
  rows: Array<Pick<FinanceStatementRow, "signedAmount">>,
): number {
  return roundMoney(
    openingBalance + rows.reduce((total, row) => total + row.signedAmount, 0),
  );
}

export async function createStatementFingerprint(input: {
  accountId: string;
  date: string;
  concept: string;
  signedAmount: number;
  currency: string;
  externalReference?: string | null;
}): Promise<string> {
  const canonical = [
    input.accountId,
    input.date,
    input.currency,
    roundMoney(input.signedAmount).toFixed(2),
    normalizeStatementConcept(input.concept),
    input.externalReference?.trim().toLocaleLowerCase("es") ?? "",
  ].join("|");
  const bytes = new TextEncoder().encode(canonical);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export function transferConfidence(input: {
  rowDate: string;
  rowSignedAmount: number;
  rowCurrency: string;
  rowAccountId: string;
  candidateDate: string;
  candidateAmount: number;
  candidateCurrency: string;
  candidateAccountId: string | null;
  candidateFlowDirection: "inflow" | "outflow" | null;
}): number | null {
  if (
    !input.candidateAccountId ||
    input.rowAccountId === input.candidateAccountId
  ) {
    return null;
  }
  if (input.rowCurrency !== input.candidateCurrency) return null;
  const rowDirection = input.rowSignedAmount > 0 ? "inflow" : "outflow";
  if (
    !input.candidateFlowDirection ||
    rowDirection === input.candidateFlowDirection
  ) {
    return null;
  }
  if (
    Math.abs(Math.abs(input.rowSignedAmount) - input.candidateAmount) > 0.01
  ) {
    return null;
  }
  const rowTime = Date.parse(`${input.rowDate}T00:00:00Z`);
  const candidateTime = Date.parse(`${input.candidateDate}T00:00:00Z`);
  const dayDistance = Math.abs(rowTime - candidateTime) / 86_400_000;
  if (dayDistance > 2) return null;
  return dayDistance === 0 ? 1 : dayDistance === 1 ? 0.95 : 0.9;
}
