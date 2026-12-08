import {
  isSuiteEnabled,
  needsSuiteOnboarding,
  primarySuitePath,
  type SuiteId,
} from "@timeflow/shared";
import { useSettingsQuery } from "../features/settings/hooks/useSettings";
import { loadCachedSettings } from "../features/settings/settings-storage";

export function useSuitePreferences() {
  const query = useSettingsQuery();
  const cached = loadCachedSettings();
  const settings = query.data?.settings ?? cached;
  // After onboarding save, trust local completion if the query hasn't caught up yet.
  const exists =
    query.data?.exists ??
    (cached.suiteOnboardingCompleted ? true : false);

  return {
    loading: query.isPending && !query.data,
    settings,
    exists,
    needsOnboarding: needsSuiteOnboarding(exists, settings),
    trakEnabled: isSuiteEnabled(settings, "trak"),
    financeEnabled: isSuiteEnabled(settings, "finance"),
    primarySuite: settings.primarySuite as SuiteId,
    primaryHomePath: primarySuitePath(settings),
    showSuiteSwitch:
      isSuiteEnabled(settings, "trak") && isSuiteEnabled(settings, "finance"),
  };
}
