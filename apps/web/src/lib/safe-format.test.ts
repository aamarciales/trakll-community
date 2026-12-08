import { describe, expect, it } from "vitest";
import { safeFormat } from "./safe-format";

describe("safeFormat", () => {
  it("formats a valid epoch ms", () => {
    expect(safeFormat(new Date(2026, 8, 2), "yyyy-MM-dd", false)).toBe(
      "2026-09-02",
    );
  });

  it("returns an em dash for invalid values", () => {
    expect(safeFormat(undefined, "d MMM yyyy")).toBe("—");
    expect(safeFormat("not-a-date", "d MMM yyyy")).toBe("—");
    expect(safeFormat(Number.NaN, "d MMM yyyy")).toBe("—");
  });
});
