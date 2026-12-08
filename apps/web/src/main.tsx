import React, { Suspense } from "react";
import ReactDOM from "react-dom/client";
import { ClerkProvider } from "@clerk/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "react-router-dom";
import { Toaster } from "sonner";
import { ApiProvider } from "./lib/api-provider";
import { LanguageProvider } from "./lib/i18n";
import { rememberNativePlatform } from "./lib/desktop-auth";
import { router } from "./router";
import {
  CLERK_ALLOWED_REDIRECT_ORIGINS,
  assertClerkPublishableKey,
  clerkAppOrigin,
} from "./lib/clerk-config";
import "./index.css";
import "./styles/tf.css";
import "./styles/shell-shared.css";

const queryClient = new QueryClient();
const localSession = import.meta.env.DEV && import.meta.env.VITE_DEV_AUTH_BYPASS === "true";
const publishableKey = localSession
  ? ""
  : assertClerkPublishableKey(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);
const appOrigin = clerkAppOrigin();

rememberNativePlatform();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ClerkProvider
      publishableKey={publishableKey}
      afterSignOutUrl={`${appOrigin}/`}
      signInFallbackRedirectUrl={`${appOrigin}/`}
      signUpFallbackRedirectUrl={`${appOrigin}/`}
      allowedRedirectOrigins={[...CLERK_ALLOWED_REDIRECT_ORIGINS]}
    >
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>
          <ApiProvider>
            <Suspense fallback={null}>
              <RouterProvider router={router} />
            </Suspense>
          </ApiProvider>
        </LanguageProvider>
        <Toaster
          position="top-center"
          duration={2500}
          offset="max(16px, env(safe-area-inset-top, 0px))"
          toastOptions={{
            classNames: { toast: "tf-toast" },
          }}
          style={
            {
              "--border-radius": "var(--radius-card)",
            } as React.CSSProperties
          }
        />
      </QueryClientProvider>
    </ClerkProvider>
  </React.StrictMode>,
);
