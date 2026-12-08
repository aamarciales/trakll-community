import type { AppSettings } from "./schemas/settings";

export const SUITE_IDS = ["trak", "finance"] as const;
export type SuiteId = (typeof SUITE_IDS)[number];

export const SUITE_HOME: Record<SuiteId, string> = {
  trak: "/today",
  finance: "/finance",
};

export function isSuiteEnabled(
  settings: AppSettings,
  suite: SuiteId,
): boolean {
  const enabled = settings.suitesEnabled ?? SUITE_IDS;
  return enabled.includes(suite);
}

export function primarySuitePath(settings: AppSettings): string {
  return SUITE_HOME[settings.primarySuite];
}

/** Accounts must complete suite onboarding until the flag is set on settings. */
export function needsSuiteOnboarding(
  _settingsExists: boolean,
  settings: AppSettings,
): boolean {
  return !settings.suiteOnboardingCompleted;
}

export function normalizeSuitePreferences(
  suitesEnabled: SuiteId[],
  primarySuite: SuiteId,
): { suitesEnabled: SuiteId[]; primarySuite: SuiteId } {
  const unique = [...new Set(suitesEnabled)].filter((id) =>
    SUITE_IDS.includes(id),
  ) as SuiteId[];
  const enabled =
    unique.length > 0 ? unique : (["trak"] as const satisfies SuiteId[]);
  const primary = enabled.includes(primarySuite) ? primarySuite : enabled[0]!;
  return { suitesEnabled: enabled, primarySuite: primary };
}
