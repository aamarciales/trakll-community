import { useEffect, useState } from "react";
import { useAuth, useUser } from "@clerk/react";
import type { DesktopSignInTokenResponse } from "@timeflow/shared";
import { ClerkAuthPanel } from "../../components/ClerkAuthPanel";
import { isAndroidMode } from "../../lib/desktop-auth";
import { clerkAppOrigin } from "../../lib/clerk-config";
import { t } from "../../lib/i18n";

const COMPLETE_URL = "trakll://auth";

export function DesktopAuthCallbackPage() {
  const { isLoaded, isSignedIn } = useUser();
  const { getToken } = useAuth();
  const [error, setError] = useState<string | null>(null);

  const from = isAndroidMode() ? "android" : "desktop";
  const callbackUrl = `${clerkAppOrigin()}/desktop-auth/callback?from=${from}`;

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;

    let cancelled = false;

    async function createDesktopSession() {
      try {
        const token = await getToken();
        const response = await fetch("/api/desktop-auth/sign-in-token", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });
        if (!response.ok) {
          throw new Error(t.auth.desktopTokenError);
        }
        const body = (await response.json()) as DesktopSignInTokenResponse;
        if (cancelled) return;
        const callback = new URL(COMPLETE_URL);
        callback.searchParams.set("ticket", body.token);
        window.location.href = callback.toString();
      } catch {
        if (!cancelled) setError(t.auth.desktopTokenError);
      }
    }

    void createDesktopSession();

    return () => {
      cancelled = true;
    };
  }, [getToken, isLoaded, isSignedIn]);

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-lg-bg px-4 py-8">
      <div className="w-full max-w-md space-y-4">
        <div className="text-center">
          <h1 className="font-serif text-balance text-3xl font-medium text-lg-ink">
            {t.brand}
          </h1>
          <p className="mt-2 text-pretty text-sm text-lg-ink-2">
            {isSignedIn ? t.auth.desktopReturning : t.auth.desktopBrowserPrompt}
          </p>
          {!isSignedIn ? (
            <p className="mt-1 text-pretty text-xs text-lg-ink-2">
              {t.auth.emailHint}
            </p>
          ) : null}
        </div>
        {error ? (
          <p className="text-center text-sm text-red-600">{error}</p>
        ) : null}
        {!isSignedIn ? <ClerkAuthPanel redirectTo={callbackUrl} /> : null}
      </div>
    </div>
  );
}
