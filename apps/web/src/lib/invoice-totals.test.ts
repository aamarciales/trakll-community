import { describe, expect, it } from "vitest";
import { invoiceSchema } from "@timeflow/shared";
import { exactAmountsLabel, invoiceAmounts } from "./invoice-totals";

const invoice = (currency: string, totalCents: number) =>
  invoiceSchema.parse({
    id: currency + totalCents,
    ownerUserId: "owner",
    clientId: "client",
    number: "001",
    status: "paid",
    issueDate: 0,
    dueDate: null,
    currency,
    subtotalCents: totalCents,
    totalCents,
    taxSnapshot: null,
    notes: null,
    sentAt: null,
    paidAt: 0,
    createdAt: 0,
    updatedAt: 0,
  });

describe("invoice currency totals", () => {
  it("preserves exact stored totals and separates currencies", () => {
    expect(
      invoiceAmounts([
        invoice("USD", 25549),
        invoice("USD", 1833),
        invoice("COP", 10000),
      ]),
    ).toEqual([
      { currency: "COP", cents: 10000 },
      { currency: "USD", cents: 27382 },
    ]);
    expect(exactAmountsLabel([{ currency: "USD", cents: 27382 }])).toBe(
      "$273.82 USD",
    );
  });
  it("shows explicit currency zeros instead of an unexplained dash", () => {
    expect(exactAmountsLabel([], ["USD", "COP", "USD"])).toBe(
      "$0 COP · $0.00 USD",
    );
  });
});
