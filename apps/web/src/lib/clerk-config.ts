/** The browser signs in at the origin hosting this installation. */
export const CLERK_APP_ORIGIN = typeof window !== "undefined" ? window.location.origin : "http://localhost:5173";
export const CLERK_ALLOWED_REDIRECT_ORIGINS = [CLERK_APP_ORIGIN];
export const CLERK_AUTHORIZED_PARTIES = [...CLERK_ALLOWED_REDIRECT_ORIGINS];

export function clerkAppOrigin(): string {
  if (typeof window !== "undefined" && window.location.origin) {
    return window.location.origin;
  }
  return CLERK_APP_ORIGIN;
}

/**
 * Vite inlines this at `pnpm build`. An empty value ships a blank page:
 * Clerk never loads, so `<Show signed-in/out>` render nothing.
 */
export function assertClerkPublishableKey(
  key: string | undefined,
): string {
  const trimmed = key?.trim() ?? "";
  if (!trimmed.startsWith("pk_")) {
    throw new Error(
      "VITE_CLERK_PUBLISHABLE_KEY is missing. Copy .env.example to apps/web/.env and set the Clerk publishable key before building.",
    );
  }
  return trimmed;
}
