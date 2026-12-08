import type { AppSettings } from "@timeflow/shared";
import type { Api } from "../../lib/api-client";

export type SettingsResponse = { settings: AppSettings; exists: boolean };

export function getSettings(api: Api) {
  return api.get<SettingsResponse>("/settings");
}

export function putSettings(api: Api, body: AppSettings) {
  return api.put<SettingsResponse>("/settings", body);
}
