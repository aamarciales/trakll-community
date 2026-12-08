import { describe, expect, it } from "vitest";
import { ocrResidualCharge } from "./ocr";

describe("ocrResidualCharge", () => {
  it("adds the MAS POR MENOS bag tax and ignores a missing grocery line", () => {
    expect(ocrResidualCharge(43940, 0, 44013)).toBe(73);
    expect(ocrResidualCharge(43940, 0, 57363)).toBeNull();
  });
});
