/** Spanish-speaking ISO 3166-1 alpha-2 regions (no GPS). */
const SPANISH_SPEAKING_REGIONS = new Set([
  "ES",
  "MX",
  "AR",
  "CO",
  "CL",
  "PE",
  "VE",
  "EC",
  "BO",
  "PY",
  "UY",
  "CR",
  "PA",
  "DO",
  "GT",
  "HN",
  "SV",
  "NI",
  "CU",
  "PR",
  "GQ",
]);

const LATAM_TIMEZONES = new Set([
  "America/Bogota",
  "America/Caracas",
  "America/Mexico_City",
  "America/Monterrey",
  "America/Tijuana",
  "America/Cancun",
  "America/Asuncion",
  "America/Buenos_Aires",
  "America/Santiago",
  "America/Lima",
  "America/Sao_Paulo",
  "America/Montevideo",
  "America/La_Paz",
  "America/Costa_Rica",
  "America/Panama",
  "America/Santo_Domingo",
  "America/Guatemala",
  "America/Guayaquil",
  "America/Havana",
  "America/Managua",
  "America/El_Salvador",
  "America/Tegucigalpa",
  "America/Puerto_Rico",
]);

export type UiLanguagePreference = "en" | "es" | "auto";
export type UiLanguage = "en" | "es";

/** True when browser locale or timezone suggests a Spanish-speaking region. */
export function detectSpanishUiRegion(): boolean {
  if (typeof navigator === "undefined") return false;

  const languages = navigator.languages?.length
    ? [...navigator.languages]
    : [navigator.language];

  for (const lang of languages) {
    if (!lang) continue;
    const normalized = lang.toLowerCase();
    if (normalized === "es" || normalized.startsWith("es-")) return true;

    try {
      const locale = new Intl.Locale(lang);
      const region = locale.region?.toUpperCase();
      if (region && SPANISH_SPEAKING_REGIONS.has(region)) return true;
    } catch {
      const match = lang.match(/[-_]([A-Za-z]{2})$/);
      const region = match?.[1]?.toUpperCase();
      if (region && SPANISH_SPEAKING_REGIONS.has(region)) return true;
    }
  }

  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (LATAM_TIMEZONES.has(tz)) return true;
  } catch {
    // ignore
  }

  return false;
}

export function resolveUiLanguage(
  preference: UiLanguagePreference | null | undefined,
): UiLanguage {
  if (preference === "en") return "en";
  if (preference === "es") return "es";
  return detectSpanishUiRegion() ? "es" : "en";
}
