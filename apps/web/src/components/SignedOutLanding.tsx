import { ClerkAuthPanel } from "./ClerkAuthPanel";
import { Button } from "./ui/button";
import { t } from "../lib/i18n";
import { isNativeMode, openDesktopBrowserSignIn } from "../lib/desktop-auth";

export function SignedOutLanding() {
  const nativeMode = isNativeMode();

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-lg-bg px-4 py-8">
      <div className="w-full max-w-md space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="font-serif text-balance text-3xl font-medium text-lg-ink">
            {t.brand}
          </h1>
          <p className="text-pretty text-sm text-lg-ink-2">{t.auth.subtitle}</p>
          {!nativeMode ? (
            <p className="text-pretty text-xs text-lg-ink-2">
              {t.auth.emailHint}
            </p>
          ) : null}
        </div>
        {nativeMode ? (
          <div className="rounded-card border border-lg-line bg-lg-card p-8 text-center shadow-foco-sm">
            <Button
              type="button"
              variant="primary"
              className="w-full"
              onClick={() => void openDesktopBrowserSignIn()}
            >
              {t.auth.signInInBrowser}
            </Button>
          </div>
        ) : (
          <ClerkAuthPanel redirectTo="/" />
        )}
      </div>
    </div>
  );
}
