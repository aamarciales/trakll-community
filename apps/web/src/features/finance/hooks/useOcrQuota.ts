import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@clerk/react";
import { fetchOcrQuota } from "@finance/lib/ocr";
import { useAuthReady } from "@finance/hooks/useAuthReady";
import { financeKeys } from "@finance/lib/query-keys";

export function useOcrQuota() {
  const { getToken } = useAuth();
  const authReady = useAuthReady();

  return useQuery({
    queryKey: financeKeys.ocrQuota,
    enabled: authReady,
    queryFn: async () => {
      const token = await getToken();
      if (!token) {
        const empty = {
          used: 0,
          limit: 0,
          remaining: 0,
          periodStart: "",
          periodEnd: "",
        };
        return {
          scanDate: "",
          daily: { ...empty, limit: 8, remaining: 8 },
          weekly: { ...empty, limit: 30, remaining: 30 },
          monthly: { ...empty, limit: 60, remaining: 60 },
          used: 0,
          limit: 8,
          remaining: 8,
          configured: false,
          unlimited: false,
        };
      }
      return fetchOcrQuota(token);
    },
    staleTime: 30_000,
  });
}
