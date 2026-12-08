import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { AppSettings } from "@timeflow/shared";
import { useApi } from "../../../lib/api-provider";
import { queryKeys } from "../../../lib/query-keys";
import { t } from "../../../lib/i18n";
import {
  cacheSettings,
  hasLocalSettings,
  loadCachedSettings,
} from "../settings-storage";
import * as api from "../api";

// One-shot per page load: push pre-D1 localStorage settings to the server the
// first time we see the server has no row yet.
let migrationAttempted = false;

export function useSettingsQuery() {
  const client = useApi();
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.settings,
    queryFn: () => api.getSettings(client),
    staleTime: 60_000,
  });

  const data = query.data;
  useEffect(() => {
    if (!data) return;
    if (data.exists) {
      cacheSettings(data.settings);
      return;
    }
    if (migrationAttempted || !hasLocalSettings()) return;
    migrationAttempted = true;
    void api
      .putSettings(client, loadCachedSettings())
      .then((res) => {
        qc.setQueryData(queryKeys.settings, (prev) => {
          const prior = prev as { exists: boolean; settings: AppSettings } | undefined;
          if (prior?.exists && prior.settings.suiteOnboardingCompleted) {
            return prior;
          }
          return res;
        });
        const latest = qc.getQueryData<{ settings: AppSettings }>(queryKeys.settings);
        if (latest?.settings) cacheSettings(latest.settings);
      })
      .catch(() => {
        migrationAttempted = false; // retry on next mount
      });
  }, [data, client, qc]);

  return query;
}

/** Server settings when loaded; localStorage cache (or defaults) meanwhile. */
export function useAppSettings(): AppSettings {
  const query = useSettingsQuery();
  return query.data?.settings ?? loadCachedSettings();
}

export function useSaveSettings() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: AppSettings) => api.putSettings(client, body),
    onSuccess: (res) => {
      qc.setQueryData(queryKeys.settings, res);
      cacheSettings(res.settings);
      toast.success(t.settings.saved);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
