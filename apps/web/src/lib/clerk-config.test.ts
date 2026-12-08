import { describe, expect, it } from "vitest";
import { assertClerkPublishableKey } from "./clerk-config";

describe("assertClerkPublishableKey", () => {
  it("rejects a missing production Clerk key", () => {
    expect(() => assertClerkPublishableKey(undefined)).toThrow(
      /VITE_CLERK_PUBLISHABLE_KEY is missing/,
    );
    expect(() => assertClerkPublishableKey("")).toThrow(
      /VITE_CLERK_PUBLISHABLE_KEY is missing/,
    );
    expect(() => assertClerkPublishableKey("not-a-key")).toThrow(
      /VITE_CLERK_PUBLISHABLE_KEY is missing/,
    );
  });

  it("accepts a Clerk publishable key", () => {
    expect(assertClerkPublishableKey("pk_test_example")).toBe("pk_test_example");
    expect(assertClerkPublishableKey(" pk_live_example ")).toBe("pk_live_example");
  });
});
