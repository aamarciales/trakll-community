import { useEffect, useState } from "react";
import { useUser } from "@clerk/react";
import { useSignIn } from "@clerk/react/legacy";
import { Navigate } from "react-router-dom";
import { homePathWithNativeParams } from "../../lib/desktop-auth";
import { t } from "../../lib/i18n";

export function DesktopAuthCompletePage() {
  const { isLoaded: userLoaded, isSignedIn } = useUser();
  const { isLoaded: signInLoaded, signIn, setActive } = useSignIn();
  const [error, setError] = useState<string | null>(null);
  const ticket = new URLSearchParams(window.location.search).get("ticket");

  useEffect(() => {
    if (!userLoaded || !signInLoaded || isSignedIn || !signIn || !ticket)
      return;
    const authTicket = ticket;
    const activeSignIn = signIn;
    const activateSession = setActive;

    let cancelled = false;

    async function completeSignIn() {
      try {
        const result = await activeSignIn.create({
          strategy: "ticket",
          ticket: authTicket,
        });
        if (!result.createdSessionId) {
          throw new Error(t.auth.desktopCompleteError);
        }
        await activateSession({ session: result.createdSessionId });
        if (!cancelled) window.location.href = homePathWithNativeParams();
      } catch {
        if (!cancelled) setError(t.auth.desktopCompleteError);
      }
    }

    void completeSignIn();

    return () => {
      cancelled = true;
    };
  }, [isSignedIn, setActive, signIn, signInLoaded, ticket, userLoaded]);

  if (isSignedIn) return <Navigate to={homePathWithNativeParams()} replace />;

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-lg-bg px-4">
      <div className="w-full max-w-sm space-y-3 rounded-card border border-lg-line bg-lg-card p-8 text-center shadow-foco-sm">
        <h1 className="font-serif text-balance text-3xl font-medium text-lg-ink">
          {t.brand}
        </h1>
        <p className="text-pretty text-sm text-lg-ink-2">
          {error ?? t.auth.desktopCompleting}
        </p>
      </div>
    </div>
  );
}
