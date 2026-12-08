import { financeEn } from "../../../lib/i18n/messages/finance-en";
import { getFinanceMessages } from "../../../lib/i18n";

/** Only known seed names are translated; user-defined category labels remain literal. */
export function displayCategoryName(name: string, isSystem = true): string {
  if (!isSystem) return name;
  const names = getFinanceMessages().systemCategoryNames;
  if (Object.prototype.hasOwnProperty.call(names, name))
    return names[name as keyof typeof names];
  const seedName = Object.entries(financeEn.systemCategoryNames).find(
    ([, label]) => label === name,
  )?.[0];
  return seedName ? names[seedName as keyof typeof names] : name;
}

/** Only the generated numeric invoice prefix is localized, never arbitrary descriptions. */
export function displayTransactionConcept(concept: string): string {
  return concept.replace(
    /^(?:Factura|Invoice)(?= \d+(?: · |$))/i,
    getFinanceMessages().invoiceConceptPrefix,
  );
}

/** Category names used for tithe-related logic (Spanish + English seeds). */
export const TITHE_CATEGORY_NAMES = new Set([
  "Diezmo",
  "Diezmo y Ofrenda",
  "Ofrendas",
  "Ofrenda",
  "Tithe",
  "Tithe & offerings",
  "Offerings",
  "Offering",
]);

export const DEBT_CATEGORY_NAMES = new Set(["Deuda", "Debt"]);

export function isTitheCategory(name: string): boolean {
  return TITHE_CATEGORY_NAMES.has(name);
}

export function isDebtCategory(name: string): boolean {
  return DEBT_CATEGORY_NAMES.has(name);
}
