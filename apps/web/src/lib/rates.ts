// Integer-safe conversion between display dollars and cents. No parseFloat on money.
export function dollarsToCents(value: string): number {
  const trimmed = value.trim();
  if (!trimmed) return 0;
  const parts = trimmed.split(".");
  const whole = Number.parseInt(parts[0] || "0", 10);
  const frac = (parts[1] ?? "").padEnd(2, "0").slice(0, 2);
  const centsPart = Number.parseInt(frac, 10);
  if (Number.isNaN(whole) || Number.isNaN(centsPart)) return 0;
  return whole * 100 + centsPart;
}

export function centsToDollarsString(cents: number): string {
  const whole = Math.floor(cents / 100);
  const frac = cents % 100;
  return `${whole}.${String(frac).padStart(2, "0")}`;
}
