import { describe, expect, it } from "vitest";
import { isInboundTransfer, isInflowTransaction } from "./tx-polarity";

describe("isInboundTransfer", () => {
  it("treats wizard received-in legs as inbound", () => {
    expect(
      isInboundTransfer({ type: "transfer", concept: "Recibido en COP" }),
    ).toBe(true);
    expect(
      isInboundTransfer({ type: "transfer", concept: "Received in COP" }),
    ).toBe(true);
  });

  it("does not treat origin-currency FX transfers as inbound", () => {
    expect(
      isInboundTransfer({
        type: "transfer",
        concept: "−USD 497.01  Transferencia USD → COP",
      }),
    ).toBe(false);
  });

  it("does not treat income as an inbound transfer", () => {
    expect(
      isInboundTransfer({ type: "income", concept: "Recibido en COP" }),
    ).toBe(false);
  });
});

describe("isInflowTransaction", () => {
  it("is true for income and inbound transfers only", () => {
    expect(
      isInflowTransaction({ type: "income", concept: "Example Studio" }),
    ).toBe(true);
    expect(
      isInflowTransaction({ type: "transfer", concept: "Recibido en COP" }),
    ).toBe(true);
    expect(
      isInflowTransaction({
        type: "expense",
        concept: "Comisión recepción (Plenti)",
      }),
    ).toBe(false);
  });
});

it("uses recorded direction for transfer legs regardless of their descriptions", () => {
  expect(
    isInflowTransaction({
      type: "transfer",
      concept: "Between my accounts",
      flowDirection: "inflow",
    }),
  ).toBe(true);
  expect(
    isInflowTransaction({
      type: "transfer",
      concept: "Recibido en COP",
      flowDirection: "outflow",
    }),
  ).toBe(false);
});
