/** Finance module currencies — USD base + local secondary per country. */

export const FINANCE_CURRENCY_CODES = [
  "USD",
  "EUR",
  "COP",
  "MXN",
  "PYG",
  "VES",
  "ARS",
  "CLP",
  "PEN",
  "BRL",
  "UYU",
  "BOB",
  "CRC",
  "PAB",
  "DOP",
  "GTQ",
] as const;

export type FinanceCurrencyCode = (typeof FINANCE_CURRENCY_CODES)[number];

export type FinanceFxSource =
  | "banrep"
  | "mindicador"
  | "frankfurter"
  | "open_er_api"
  | "manual";

export interface FinanceCurrencyMeta {
  code: FinanceCurrencyCode;
  /** Spanish label for product UI. */
  labelEs: string;
  decimals: 0 | 2;
  /** Prefix amounts with "$" (common for peso-family currencies). */
  usesDollarSymbol: boolean;
  fxSource: FinanceFxSource;
  /** Fallback units of this currency per 1 USD when auto-fetch fails. */
  fallbackUsdRate: number;
}

export const FINANCE_CURRENCIES: Record<
  FinanceCurrencyCode,
  FinanceCurrencyMeta
> = {
  USD: {
    code: "USD",
    labelEs: "Dólar estadounidense",
    decimals: 2,
    usesDollarSymbol: false,
    fxSource: "manual",
    fallbackUsdRate: 1,
  },
  EUR: {
    code: "EUR",
    labelEs: "Euro",
    decimals: 2,
    usesDollarSymbol: false,
    fxSource: "frankfurter",
    fallbackUsdRate: 0.92,
  },
  COP: {
    code: "COP",
    labelEs: "Peso colombiano",
    decimals: 0,
    usesDollarSymbol: true,
    fxSource: "banrep",
    fallbackUsdRate: 4200,
  },
  MXN: {
    code: "MXN",
    labelEs: "Peso mexicano",
    decimals: 2,
    usesDollarSymbol: true,
    fxSource: "frankfurter",
    fallbackUsdRate: 17,
  },
  PYG: {
    code: "PYG",
    labelEs: "Guaraní paraguayo",
    decimals: 0,
    usesDollarSymbol: true,
    fxSource: "open_er_api",
    fallbackUsdRate: 7500,
  },
  VES: {
    code: "VES",
    labelEs: "Bolívar venezolano",
    decimals: 2,
    usesDollarSymbol: true,
    fxSource: "open_er_api",
    fallbackUsdRate: 50,
  },
  ARS: {
    code: "ARS",
    labelEs: "Peso argentino",
    decimals: 2,
    usesDollarSymbol: true,
    fxSource: "open_er_api",
    fallbackUsdRate: 1000,
  },
  CLP: {
    code: "CLP",
    labelEs: "Peso chileno",
    decimals: 0,
    usesDollarSymbol: true,
    fxSource: "mindicador",
    fallbackUsdRate: 950,
  },
  PEN: {
    code: "PEN",
    labelEs: "Sol peruano",
    decimals: 2,
    usesDollarSymbol: true,
    fxSource: "open_er_api",
    fallbackUsdRate: 3.7,
  },
  BRL: {
    code: "BRL",
    labelEs: "Real brasileño",
    decimals: 2,
    usesDollarSymbol: true,
    fxSource: "frankfurter",
    fallbackUsdRate: 5.5,
  },
  UYU: {
    code: "UYU",
    labelEs: "Peso uruguayo",
    decimals: 2,
    usesDollarSymbol: true,
    fxSource: "open_er_api",
    fallbackUsdRate: 40,
  },
  BOB: {
    code: "BOB",
    labelEs: "Boliviano",
    decimals: 2,
    usesDollarSymbol: true,
    fxSource: "open_er_api",
    fallbackUsdRate: 6.9,
  },
  CRC: {
    code: "CRC",
    labelEs: "Colón costarricense",
    decimals: 0,
    usesDollarSymbol: true,
    fxSource: "open_er_api",
    fallbackUsdRate: 520,
  },
  PAB: {
    code: "PAB",
    labelEs: "Balboa panameño",
    decimals: 2,
    usesDollarSymbol: true,
    fxSource: "frankfurter",
    fallbackUsdRate: 1,
  },
  DOP: {
    code: "DOP",
    labelEs: "Peso dominicano",
    decimals: 2,
    usesDollarSymbol: true,
    fxSource: "open_er_api",
    fallbackUsdRate: 58,
  },
  GTQ: {
    code: "GTQ",
    labelEs: "Quetzal guatemalteco",
    decimals: 2,
    usesDollarSymbol: true,
    fxSource: "open_er_api",
    fallbackUsdRate: 7.8,
  },
};

/** Country presets — selecting one sets the secondary (local) currency. */
export const FINANCE_COUNTRY_PRESETS = [
  { countryCode: "CO", labelEs: "Colombia", currency: "COP" as const },
  { countryCode: "MX", labelEs: "México", currency: "MXN" as const },
  { countryCode: "PY", labelEs: "Paraguay", currency: "PYG" as const },
  { countryCode: "VE", labelEs: "Venezuela", currency: "VES" as const },
  { countryCode: "AR", labelEs: "Argentina", currency: "ARS" as const },
  { countryCode: "CL", labelEs: "Chile", currency: "CLP" as const },
  { countryCode: "PE", labelEs: "Perú", currency: "PEN" as const },
  { countryCode: "BR", labelEs: "Brasil", currency: "BRL" as const },
  { countryCode: "UY", labelEs: "Uruguay", currency: "UYU" as const },
  { countryCode: "BO", labelEs: "Bolivia", currency: "BOB" as const },
  { countryCode: "CR", labelEs: "Costa Rica", currency: "CRC" as const },
  { countryCode: "PA", labelEs: "Panamá", currency: "PAB" as const },
  {
    countryCode: "DO",
    labelEs: "República Dominicana",
    currency: "DOP" as const,
  },
  { countryCode: "GT", labelEs: "Guatemala", currency: "GTQ" as const },
] as const;

export type FinanceCountryCode =
  (typeof FINANCE_COUNTRY_PRESETS)[number]["countryCode"];

export function getFinanceCurrency(code: string): FinanceCurrencyMeta {
  const meta = FINANCE_CURRENCIES[code as FinanceCurrencyCode];
  if (meta) return meta;
  return FINANCE_CURRENCIES.USD;
}

export function isFinanceCurrencyCode(
  code: string,
): code is FinanceCurrencyCode {
  return (FINANCE_CURRENCY_CODES as readonly string[]).includes(code);
}

/** Local (non-USD, non-EUR) currencies that use a USD cross-rate. */
export function isLocalFinanceCurrency(code: FinanceCurrencyCode): boolean {
  return code !== "USD" && code !== "EUR";
}

export function getFinanceFxSourceLabel(source: FinanceFxSource): string {
  switch (source) {
    case "banrep":
      return "TRM oficial — Banco de la República (Colombia)";
    case "mindicador":
      return "Dólar observado — Banco Central de Chile (mindicador.cl)";
    case "frankfurter":
      return "Referencia diaria — Frankfurter (BCE)";
    case "open_er_api":
      return "Tipo de cambio diario — open.er-api.com";
    case "manual":
      return "Manual / respaldo";
  }
}
