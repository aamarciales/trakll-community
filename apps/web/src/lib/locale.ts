import { enUS, es } from "date-fns/locale";
import type { Locale } from "date-fns";
import { getResolvedLanguage } from "./i18n/language-state";

export function getDisplayLocale() {
  return getResolvedLanguage() === "es" ? es : enUS;
}

export function getNumberLocale() {
  return getResolvedLanguage() === "es" ? "es-419" : "en-US";
}

/**
 * Live view of the current date-fns locale. A plain `const` would freeze the
 * locale chosen at module load — which runs before initLanguage() resolves the
 * user's language — so every date would render in English regardless of the
 * setting. The proxy defers each property read to the locale active *now*.
 */
export const displayLocale: Locale = new Proxy({} as Locale, {
  get(_target, prop) {
    return getDisplayLocale()[prop as keyof Locale];
  },
});
