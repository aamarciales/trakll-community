import { describe, expect, it } from "vitest";
import { centsToDecimal } from "./cents-to-decimal";
import {
  buildPatrimonioIncomePayload,
  getPatrimonioApiBase,
  resolvePatrimonioApiBase,
  resolvePatrimonioIncomeUrl,
} from "./patrimonio-sync";

describe("centsToDecimal", () => {
  it("converts integer cents to a decimal amount", () => {
    expect(centsToDecimal(150000)).toBe(1500);
    expect(centsToDecimal(99)).toBe(0.99);
    expect(centsToDecimal(0)).toBe(0);
  });
});

describe("resolvePatrimonioApiBase", () => {
  it("appends /api when the base URL omits it", () => {
    expect(
      resolvePatrimonioApiBase("https://finance-app.example.workers.dev"),
    ).toBe("https://finance-app.example.workers.dev/api");
    expect(
      resolvePatrimonioApiBase("https://finance-app.example.workers.dev/"),
    ).toBe("https://finance-app.example.workers.dev/api");
  });

  it("keeps an existing /api suffix", () => {
    expect(
      resolvePatrimonioApiBase("https://finance-app.example.workers.dev/api"),
    ).toBe("https://finance-app.example.workers.dev/api");
    expect(
      resolvePatrimonioApiBase("https://finance-app.example.workers.dev/api/"),
    ).toBe("https://finance-app.example.workers.dev/api");
  });
});

describe("getPatrimonioApiBase", () => {
  it("requires an explicit URL for external sync", () => {
    expect(() => getPatrimonioApiBase({} as Env)).toThrow("PATRIMONIO_API_URL");
  });
});

describe("resolvePatrimonioIncomeUrl", () => {
  it("builds the trakll income integration endpoint", () => {
    const url = resolvePatrimonioIncomeUrl({
      PATRIMONIO_API_URL: "https://finance-app.example.workers.dev",
      PATRIMONIO_INTEGRATION_SECRET: "secret",
    } as Env);
    expect(url).toBe(
      "https://finance-app.example.workers.dev/api/integrations/trakll/income",
    );
  });
});

describe("buildPatrimonioIncomePayload", () => {
  it("builds the patrimonio income contract from invoice fields", () => {
    const payload = buildPatrimonioIncomePayload({
      invoiceId: "inv-1",
      invoiceNumber: "2026-001",
      clientName: "Acme Corp",
      totalCents: 250050,
      currency: "USD",
      paidAtMs: Date.parse("2026-06-07T12:00:00.000Z"),
      issueDateMs: Date.parse("2026-06-01T00:00:00.000Z"),
    });

    expect(payload).toEqual({
      externalId: "inv-1",
      amount: 2500.5,
      currency: "USD",
      date: "2026-06-07",
      concept: "Invoice 2026-001 · Acme Corp",
      clientName: "Acme Corp",
      invoiceNumber: "2026-001",
      issueDate: "2026-06-01",
    });
  });
});
