import { useQuery } from "@tanstack/react-query";
import { useApi } from "../../../lib/api-provider";
import { queryKeys } from "../../../lib/query-keys";
import { browserTimeZone } from "../../../lib/zoned-calendar";
import * as api from "../api";

export function useDashboardSummary() {
  const client = useApi();
  const timeZone = browserTimeZone();
  return useQuery({
    queryKey: queryKeys.dashboardSummaryForZone(timeZone),
    queryFn: () => api.getDashboardSummary(client, timeZone),
  });
}
