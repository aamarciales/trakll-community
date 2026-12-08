import {
  FINANCE_COUNTRY_PRESETS,
  type FinanceCountryCode,
} from "./finance-currencies";

const TZ_TO_COUNTRY: Partial<Record<string, FinanceCountryCode>> = {
  "America/Bogota": "CO",
  "America/Caracas": "VE",
  "America/Mexico_City": "MX",
  "America/Monterrey": "MX",
  "America/Tijuana": "MX",
  "America/Cancun": "MX",
  "America/Asuncion": "PY",
  "America/Buenos_Aires": "AR",
  "America/Santiago": "CL",
  "America/Lima": "PE",
  "America/Sao_Paulo": "BR",
  "America/Montevideo": "UY",
  "America/La_Paz": "BO",
  "America/Costa_Rica": "CR",
  "America/Panama": "PA",
  "America/Santo_Domingo": "DO",
  "America/Guatemala": "GT",
};

const PRESET_CODES = new Set(FINANCE_COUNTRY_PRESETS.map((p) => p.countryCode));

function isPresetCountry(code: string): code is FinanceCountryCode {
  return PRESET_CODES.has(code as FinanceCountryCode);
}

/** Best-effort country guess from browser locale + timezone (no GPS). */
export function detectFinanceCountryCode(): FinanceCountryCode | null {
  if (typeof navigator === "undefined") return null;

  const languages = navigator.languages?.length
    ? [...navigator.languages]
    : [navigator.language];

  for (const lang of languages) {
    if (!lang) continue;
    try {
      const locale = new Intl.Locale(lang);
      const region = locale.region?.toUpperCase();
      if (region && isPresetCountry(region)) return region;
    } catch {
      const match = lang.match(/[-_]([A-Za-z]{2})$/);
      const region = match?.[1]?.toUpperCase();
      if (region && isPresetCountry(region)) return region;
    }
  }

  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const fromTz = TZ_TO_COUNTRY[tz];
    if (fromTz) return fromTz;
  } catch {
    // ignore
  }

  return null;
}

export function countryCodeToCurrency(
  countryCode: FinanceCountryCode,
): (typeof FINANCE_COUNTRY_PRESETS)[number]["currency"] | null {
  return (
    FINANCE_COUNTRY_PRESETS.find((p) => p.countryCode === countryCode)
      ?.currency ?? null
  );
}
