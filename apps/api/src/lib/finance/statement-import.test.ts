import { describe, expect, it } from "vitest";
import {
  calculateStatementClosingBalance,
  createStatementFingerprint,
  normalizeStatementConcept,
  transferConfidence,
} from "./statement-import";

describe("statement import", () => {
  it("normalizes concepts and creates stable duplicate fingerprints", async () => {
    expect(normalizeStatementConcept("  Pago   GOOGLE  ")).toBe("pago google");
    const first = await createStatementFingerprint({
      accountId: "nu",
      date: "2026-08-30",
      concept: "Pago   GOOGLE",
      signedAmount: -62_298,
      currency: "COP",
    });
    const second = await createStatementFingerprint({
      accountId: "nu",
      date: "2026-08-30",
      concept: "  pago google ",
      signedAmount: -62_298,
      currency: "COP",
    });
    expect(first).toBe(second);
  });

  it("calculates the expected closing balance with signed rows", () => {
    expect(
      calculateStatementClosingBalance(100_000, [
        { signedAmount: 50_000 },
        { signedAmount: -20_000.125 },
      ]),
    ).toBe(129_999.88);
  });

  it("suggests only equal opposite movements in different accounts", () => {
    expect(
      transferConfidence({
        rowDate: "2026-08-30",
        rowSignedAmount: 960_486,
        rowCurrency: "COP",
        rowAccountId: "nu",
        candidateDate: "2026-08-30",
        candidateAmount: 960_486,
        candidateCurrency: "COP",
        candidateAccountId: "bancolombia",
        candidateFlowDirection: "outflow",
      }),
    ).toBe(1);
    expect(
      transferConfidence({
        rowDate: "2026-08-30",
        rowSignedAmount: 960_486,
        rowCurrency: "COP",
        rowAccountId: "nu",
        candidateDate: "2026-08-30",
        candidateAmount: 960_486,
        candidateCurrency: "COP",
        candidateAccountId: "nu",
        candidateFlowDirection: "outflow",
      }),
    ).toBeNull();
  });
});
