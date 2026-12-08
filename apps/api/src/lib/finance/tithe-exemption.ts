/** Income transactions with any of these values skip auto tithe commitment generation. */
export type TitheExemption = "exempt" | "already_tithed" | "loan_proceeds";

export function shouldGenerateTitheCommitment(
  exemption: TitheExemption | null | undefined,
): boolean {
  return !exemption;
}

export function parseTitheExemption(value: unknown): TitheExemption | null {
  if (
    value === "exempt" ||
    value === "already_tithed" ||
    value === "loan_proceeds"
  ) {
    return value;
  }
  return null;
}
