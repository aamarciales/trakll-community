import { useState } from "react";
import { SignIn, SignUp } from "@clerk/react";
import { clerkAppOrigin } from "../lib/clerk-config";
import { cn } from "../lib/cn";
import { useT } from "../lib/i18n";

type ClerkAuthPanelProps = {
  /** Absolute URL or app-relative path to land on after auth. */
  redirectTo?: string;
};

/** Embedded Clerk sign-in / sign-up — explicit tabs so email registration is discoverable. */
export function ClerkAuthPanel({ redirectTo = "/" }: ClerkAuthPanelProps) {
  const t = useT();
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const origin = clerkAppOrigin();
  const redirectUrl = redirectTo.startsWith("http")
    ? redirectTo
    : `${origin}${redirectTo}`;

  const sharedProps = {
    routing: "hash" as const,
    forceRedirectUrl: redirectUrl,
    fallbackRedirectUrl: redirectUrl,
  };

  return (
    <div className="w-full max-w-[420px] space-y-4">
      <div
        className="grid grid-cols-2 gap-1 rounded-[13px] border border-[var(--line)] bg-[var(--inset)] p-1"
        role="tablist"
        aria-label={t.auth.authModeLabel}
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "sign-in"}
          className={cn(
            "rounded-[11px] py-2 text-sm font-semibold transition-colors",
            mode === "sign-in"
              ? "bg-[var(--card)] text-[var(--ink)] shadow-sm"
              : "text-[var(--ink-2)] hover:text-[var(--ink)]",
          )}
          onClick={() => setMode("sign-in")}
        >
          {t.auth.signIn}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "sign-up"}
          className={cn(
            "rounded-[11px] py-2 text-sm font-semibold transition-colors",
            mode === "sign-up"
              ? "bg-[var(--card)] text-[var(--ink)] shadow-sm"
              : "text-[var(--ink-2)] hover:text-[var(--ink)]",
          )}
          onClick={() => setMode("sign-up")}
        >
          {t.auth.signUp}
        </button>
      </div>

      <div className="flex w-full justify-center [&_.cl-rootBox]:mx-auto">
        {mode === "sign-in" ? (
          <SignIn
            {...sharedProps}
            signUpForceRedirectUrl={redirectUrl}
          />
        ) : (
          <SignUp
            {...sharedProps}
            signInForceRedirectUrl={redirectUrl}
          />
        )}
      </div>
    </div>
  );
}
