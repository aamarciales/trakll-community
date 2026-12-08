/** Dev auth headers — only active when VITE_DEV_AUTH_BYPASS=true (never in production builds). */
export function isDevAuthBypass(): boolean {
  return import.meta.env.VITE_DEV_AUTH_BYPASS === "true";
}

export function devAuthHeaders(): Record<string, string> {
  if (!isDevAuthBypass()) return {};
  return {
    "x-dev-user": import.meta.env.VITE_DEV_USER_ID ?? "user_dev_local",
    "x-dev-email":
      import.meta.env.VITE_DEV_USER_EMAIL ?? "dev@local.test",
  };
}
