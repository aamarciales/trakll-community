import { describe, expect, it } from "vitest";
import {
  canTransition,
  isInvoiceOverdue,
  paidAtForStatus,
} from "./invoice-status";

describe("isInvoiceOverdue", () => {
  it("is overdue when sent and past due date", () => {
    expect(isInvoiceOverdue("sent", Date.now() - 1000)).toBe(true);
  });

  it("is not overdue for paid or draft", () => {
    expect(isInvoiceOverdue("paid", Date.now() - 1000)).toBe(false);
    expect(isInvoiceOverdue("draft", Date.now() - 1000)).toBe(false);
  });
});

describe("canTransition", () => {
  it("allows draft to sent and cancelled", () => {
    expect(canTransition("draft", "sent")).toBe(true);
    expect(canTransition("draft", "cancelled")).toBe(true);
    expect(canTransition("draft", "paid")).toBe(false);
  });

  it("blocks transitions from paid", () => {
    expect(canTransition("paid", "sent")).toBe(false);
  });
});

describe("paidAtForStatus", () => {
  it("sets paidAt when marking paid", () => {
    const now = 1_700_000_000_000;
    expect(paidAtForStatus("paid", null, now)).toBe(now);
    expect(paidAtForStatus("paid", now - 1, now)).toBe(now - 1);
  });

  it("clears paidAt for non-paid statuses", () => {
    expect(paidAtForStatus("sent", 123, Date.now())).toBeNull();
  });
});
