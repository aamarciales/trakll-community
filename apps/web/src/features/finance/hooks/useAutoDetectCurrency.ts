import { useEffect, useRef } from "react";
import {
  countryCodeToCurrency,
  detectFinanceCountryCode,
} from "@timeflow/shared";
import { useSettings } from "@finance/hooks/useSettings";

/**
 * On first visit (no country in settings), guess country from locale/timezone
 * and set secondary currency. Skips when the user already chose a country.
 */
export function useAutoDetectCurrency() {
  const { settings, loading, setSetting } = useSettings();
  const ran = useRef(false);

  useEffect(() => {
    if (loading || !settings || ran.current) return;
    if (settings.countryCode) return;

    const detected = detectFinanceCountryCode();
    if (!detected) return;

    const currency = countryCodeToCurrency(detected);
    if (!currency) return;

    ran.current = true;
    void (async () => {
      await setSetting("countryCode", detected);
      await setSetting("secondaryCurrency", currency);
    })();
  }, [loading, settings, setSetting]);
}
