import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  type FinanceCurrencyCode,
  type FinanceFxSource,
  getFinanceCurrency,
} from "@timeflow/shared";
import { useSettings } from "@finance/hooks/useSettings";
import { useForex } from "@finance/hooks/useForex";
import { useApi } from "@finance/lib/api";
import { useAuthReady } from "@finance/hooks/useAuthReady";
import { financeKeys } from "@finance/lib/query-keys";

interface FxRateApiResponse {
  currency: FinanceCurrencyCode;
  rate: number;
  source: FinanceFxSource;
  date: string;
  fetchedAt: string;
  eurToUsd: number;
  isManualOverride: boolean;
}

export function useFxRates() {
  const { settings } = useSettings();
  const secondaryCurrency = (settings?.secondaryCurrency ??
    "COP") as FinanceCurrencyCode;
  const api = useApi();
  const authReady = useAuthReady();
  const { eurToUsd: clientEurToUsd, loading: forexLoading } = useForex();

  const { data, isLoading, error } = useQuery({
    queryKey: financeKeys.fxSecondary(secondaryCurrency),
    queryFn: () =>
      api.get<FxRateApiResponse>(`/fx-rate?currency=${secondaryCurrency}`),
    staleTime: 60 * 60 * 1000,
    enabled:
      authReady && secondaryCurrency !== "USD" && secondaryCurrency !== "EUR",
  });

  const autoRate =
    data?.rate ?? getFinanceCurrency(secondaryCurrency).fallbackUsdRate;
  const secondaryRate = data?.isManualOverride ? autoRate : autoRate;
  const source: FinanceFxSource = data?.source ?? "manual";

  return {
    secondaryCurrency,
    secondaryRate,
    trm: secondaryRate,
    eurToUsd: data?.eurToUsd ?? clientEurToUsd,
    source,
    loading: isLoading || forexLoading,
    error,
    date: data?.date ?? format(new Date(), "yyyy-MM-dd"),
    lastUpdated: data?.fetchedAt,
    isManualOverride: data?.isManualOverride ?? false,
  };
}
