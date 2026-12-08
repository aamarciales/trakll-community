// Single source of money math on the API side. Integer cents only.
// See docs/04-conventions.md.

// Amount for a tracked duration at a given rate. Round exactly once, here.
export function amountCents(seconds: number, rateCents: number): number {
  return Math.round((seconds / 3600) * rateCents);
}

export function sumCents(values: number[]): number {
  return values.reduce((acc, v) => acc + v, 0);
}
