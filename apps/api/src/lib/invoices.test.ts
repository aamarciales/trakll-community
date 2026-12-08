import { describe, expect, it } from "vitest";
import {
  isInvoiceNumberUniqueViolation,
  nextInvoiceNumber,
  nextInvoiceNumberAfterMax,
} from "./invoices";

describe("nextInvoiceNumber", () => {
  it("starts at 000001 when no prior invoice", () => {
    expect(nextInvoiceNumber(undefined)).toBe("000001");
  });

  it("increments the last number", () => {
    expect(nextInvoiceNumber("000013")).toBe("000014");
  });
});

describe("nextInvoiceNumberAfterMax", () => {
  it("starts at 000001 when owner has no invoices", () => {
    expect(nextInvoiceNumberAfterMax(null)).toBe("000001");
    expect(nextInvoiceNumberAfterMax(undefined)).toBe("000001");
  });

  it("increments from numeric max regardless of createdAt order", () => {
    // With 000001 and 000010 present, max is 10 → next is 000011 even if 000001
    // was created most recently.
    expect(nextInvoiceNumberAfterMax(10)).toBe("000011");
  });
});

describe("isInvoiceNumberUniqueViolation", () => {
  it("detects invoice number unique-index conflicts", () => {
    expect(
      isInvoiceNumberUniqueViolation(
        new Error(
          "D1_ERROR: UNIQUE constraint failed: invoices.owner_user_id, invoices.number: SQLITE_CONSTRAINT",
        ),
      ),
    ).toBe(true);

    expect(
      isInvoiceNumberUniqueViolation(
        new Error(
          "D1_ERROR: UNIQUE constraint failed: invoices_owner_number_uniq: SQLITE_CONSTRAINT",
        ),
      ),
    ).toBe(true);

    expect(
      isInvoiceNumberUniqueViolation(
        new Error("D1_ERROR: UNIQUE constraint failed: clients.id: SQLITE_CONSTRAINT"),
      ),
    ).toBe(false);
  });
});
