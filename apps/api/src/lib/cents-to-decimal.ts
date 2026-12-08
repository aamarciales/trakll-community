// Convert integer minor units (cents) to a decimal amount for external systems
// that store floats. Exact for currencies with 2 decimal places.
export function centsToDecimal(cents: number): number {
  return cents / 100;
}
