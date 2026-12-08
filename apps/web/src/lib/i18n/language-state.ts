import type { UiLanguage, UiLanguagePreference } from "@timeflow/shared";
import { resolveUiLanguage } from "@timeflow/shared";
import { en, type UiMessages } from "./messages/en";
import { es } from "./messages/es";

export type { UiMessages };

const MESSAGES: Record<UiLanguage, UiMessages> = {
  en,
  es: es as unknown as UiMessages,
};

const STORAGE_KEY = "trakll-ui-language";

let resolvedLanguage: UiLanguage = "en";
let preference: UiLanguagePreference = "auto";

export function getLanguagePreference(): UiLanguagePreference {
  return preference;
}

export function getResolvedLanguage(): UiLanguage {
  return resolvedLanguage;
}

export function getMessages(): UiMessages {
  return MESSAGES[resolvedLanguage];
}

export function loadLanguagePreference(): UiLanguagePreference {
  if (typeof localStorage === "undefined") return "auto";
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === "en" || raw === "es" || raw === "auto") return raw;
  } catch {
    // ignore
  }
  return "auto";
}

export function saveLanguagePreference(next: UiLanguagePreference): void {
  preference = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // ignore
  }
  applyLanguagePreference(next);
}

export function applyLanguagePreference(
  next: UiLanguagePreference = preference,
): UiLanguage {
  preference = next;
  resolvedLanguage = resolveUiLanguage(next);
  if (typeof document !== "undefined") {
    document.documentElement.lang = resolvedLanguage;
  }
  return resolvedLanguage;
}

export function initLanguage(): UiLanguage {
  preference = loadLanguagePreference();
  return applyLanguagePreference(preference);
}

/** Deep proxy so `t.nav.today` works and reads the active catalog. */
function createNestedProxy(getParent: () => Record<string, unknown>): unknown {
  return new Proxy({} as Record<string, unknown>, {
    get(_target, prop: string) {
      const value = getParent()[prop];
      if (value && typeof value === "object") {
        return createNestedProxy(() => value as Record<string, unknown>);
      }
      return value;
    },
  });
}

export function createMessagesProxy(): UiMessages {
  return new Proxy({} as UiMessages, {
    get(_target, prop: string) {
      const value = getMessages()[prop as keyof UiMessages];
      if (value && typeof value === "object") {
        return createNestedProxy(() => value as Record<string, unknown>);
      }
      return value;
    },
  });
}

export function getFinanceMessages() {
  return getMessages().finance;
}

/** Replace `{key}` placeholders in a template string. */
export function fmt(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    String(vars[key] ?? `{${key}}`),
  );
}

/** Static proxy — safe to import; remount app on language change for full refresh. */
export const t = createMessagesProxy();
