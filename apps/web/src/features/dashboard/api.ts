import type { DashboardSummary } from "@timeflow/shared";
import type { Api } from "../../lib/api-client";

export function getDashboardSummary(api: Api, timeZone: string) {
  return api.get<DashboardSummary>(
    `/dashboard/summary?${new URLSearchParams({ timeZone })}`,
  );
}
