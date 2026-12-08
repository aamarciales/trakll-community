import {
  appSettingsSchema,
  defaultAppSettings,
  type AppSettings,
} from "@timeflow/shared";

export type SettingsSection =
  | "app"
  | "profile"
  | "business"
  | "billing"
  | "notifications"
  | "account";
export type { AppSettings };

// The server (D1 `settings` table) is the source of truth; localStorage is a
// cache so invoice rendering and the settings form work before the query
// resolves (and as the migration source for pre-D1 installs).
const STORAGE_KEY = "timeflow-settings";

export function loadCachedSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultAppSettings();
    const merged = {
      ...defaultAppSettings(),
      ...(JSON.parse(raw) as Partial<AppSettings>),
    };
    const parsed = appSettingsSchema.safeParse(merged);
    return parsed.success ? parsed.data : defaultAppSettings();
  } catch {
    return defaultAppSettings();
  }
}

export function cacheSettings(settings: AppSettings): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

/** True when this browser has settings saved by the pre-D1 localStorage version. */
export function hasLocalSettings(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) != null;
  } catch {
    return false;
  }
}
