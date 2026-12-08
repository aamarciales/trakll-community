import type { Transaction } from "@finance/types/domain";

/**
 * Inbound FX leg from the intl payment wizard ("Recibido en COP").
 * Transfers are stored as unsigned amounts; only this leg is money arriving.
 */
export function isInboundTransfer(
  tx: Pick<Transaction, "type" | "concept" | "flowDirection">,
): boolean {
  if (tx.type !== "transfer") return false;
  if (tx.flowDirection) return tx.flowDirection === "inflow";
  const concept = tx.concept.trim();
  return /^Recibido en /i.test(concept) || /^Received in /i.test(concept);
}

/** Green / unsigned in lists: income and inbound FX transfers. */
export function isInflowTransaction(
  tx: Pick<Transaction, "type" | "concept" | "flowDirection">,
): boolean {
  if (tx.flowDirection) return tx.flowDirection === "inflow";
  return tx.type === "income" || isInboundTransfer(tx);
}
