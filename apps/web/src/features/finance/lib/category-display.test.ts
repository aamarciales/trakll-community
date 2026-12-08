import { afterEach, describe, expect, it } from "vitest";
import { applyLanguagePreference } from "../../../lib/i18n";
import {
  displayCategoryName,
  displayTransactionConcept,
} from "./category-display";

afterEach(() => applyLanguagePreference("en"));

describe("Finance locale labels", () => {
  it("shows system category labels in the selected language", () => {
    applyLanguagePreference("es");
    expect(displayCategoryName("Supermercado")).toBe("Supermercado");
    applyLanguagePreference("en");
    expect(displayCategoryName("Supermercado")).toBe("Groceries");
  });
  it("preserves custom category names", () => {
    applyLanguagePreference("en");
    expect(displayCategoryName("Supermercado", false)).toBe("Supermercado");
    expect(displayCategoryName("My own label")).toBe("My own label");
  });
  it("localizes generated invoice concepts without rewriting custom descriptions", () => {
    applyLanguagePreference("es");
    expect(displayTransactionConcept("Invoice 000001 · Customer")).toBe(
      "Factura 000001 · Customer",
    );
    expect(displayTransactionConcept("Invoice design work")).toBe(
      "Invoice design work",
    );
    applyLanguagePreference("en");
    expect(displayTransactionConcept("Factura 000001 · Customer")).toBe(
      "Invoice 000001 · Customer",
    );
  });
});

it("translates English system seed labels into Spanish", () => {
  applyLanguagePreference("es");
  expect(displayCategoryName("Groceries")).toBe("Supermercado");
  expect(displayCategoryName("Groceries", false)).toBe("Groceries");
});
