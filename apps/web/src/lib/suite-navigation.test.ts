import { describe, expect, it } from "vitest";
import { canonicalizeTrackPath } from "./suite-navigation";

describe("canonicalizeTrackPath", () => {
  it("moves the old Track home `/` to `/today`", () => {
    expect(canonicalizeTrackPath("/")).toBe("/today");
    expect(canonicalizeTrackPath("/?desktop=1")).toBe("/today?desktop=1");
  });

  it("leaves other Track paths alone", () => {
    expect(canonicalizeTrackPath("/goals")).toBe("/goals");
    expect(canonicalizeTrackPath("/today")).toBe("/today");
  });
});
