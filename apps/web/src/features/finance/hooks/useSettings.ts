import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useApi } from "@finance/lib/api";
import { useAuthReady } from "@finance/hooks/useAuthReady";
import type {
  FinanceSettings,
  TitheConfig,
  TaxProfile,
} from "@finance/types/domain";
import { financeKeys } from "@finance/lib/query-keys";

const DEFAULT_TITHE_CONFIG: TitheConfig = {
  enabled: false,
  tithePercentByIncomeCategory: {},
  defaultTithe: 10,
  defaultOffering: 10,
  destination: "Iglesia local",
};

const DEFAULT_TAX_PROFILE: TaxProfile = {
  residentStatus: "resident",
  regime: "none",
  activityCode: "",
  isVATResponsible: false,
  validatedByAccountant: false,
};

export const DEFAULT_FINANCE_SETTINGS: FinanceSettings = {
  baseCurrency: "USD",
  secondaryCurrency: "COP",
  displayName: "Usuario",
  titheConfig: DEFAULT_TITHE_CONFIG,
  taxProfile: DEFAULT_TAX_PROFILE,
  ocrProvider: "off",
  autoCategorize: true,
  monthlyTaxProvisionRate: 0.02,
};

export function normalizeFinanceSettings(raw: FinanceSettings): FinanceSettings {
  const tithe = raw.titheConfig ?? DEFAULT_TITHE_CONFIG;
  return {
    ...DEFAULT_FINANCE_SETTINGS,
    ...raw,
    titheConfig: {
      ...DEFAULT_TITHE_CONFIG,
      ...tithe,
      enabled: tithe.enabled === true,
    },
    taxProfile: {
      ...DEFAULT_TAX_PROFILE,
      ...(raw.taxProfile ?? {}),
    },
  };
}

const DEFAULT_SETTINGS = DEFAULT_FINANCE_SETTINGS;

export function useSettings() {
  const api = useApi();
  const authReady = useAuthReady();
  const queryClient = useQueryClient();

  const { data: settings, isLoading } = useQuery({
    queryKey: financeKeys.settings,
    enabled: authReady,
    queryFn: async (): Promise<FinanceSettings> => {
      const all: any[] = await api.get("/settings");
      const fromApi = Object.fromEntries(
        all.filter((s) => !s.key.startsWith("__")).map((s) => [s.key, s.value]),
      ) as Partial<FinanceSettings>;

      return normalizeFinanceSettings({
        ...DEFAULT_SETTINGS,
        ...fromApi,
      } as FinanceSettings);
    },
  });

  const { mutateAsync: setSettingMutate } = useMutation({
    mutationFn: async ({ key, value }: { key: string; value: any }) => {
      await api.put(`/settings/${key}`, value);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: financeKeys.settings });
    },
  });

  async function setSetting<K extends keyof FinanceSettings>(
    key: K,
    value: FinanceSettings[K],
  ) {
    await setSettingMutate({ key: String(key), value });
  }

  return { settings: settings ?? null, loading: isLoading, setSetting };
}
