/** Proportional FX amounts for a slice of a parent transaction total. */
export function proportionalFxAmounts(
  partAmount: number,
  totalAmount: number,
  amountInBase: number,
  amountInSecondary: number,
): { amountInBase: number; amountInSecondary: number } {
  if (totalAmount <= 0) {
    return { amountInBase: 0, amountInSecondary: 0 };
  }
  const ratio = partAmount / totalAmount;
  return {
    amountInBase: Math.round(amountInBase * ratio * 100) / 100,
    amountInSecondary: Math.round(amountInSecondary * ratio * 100) / 100,
  };
}
