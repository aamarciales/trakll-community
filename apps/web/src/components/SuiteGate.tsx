import { useEffect, type ReactNode } from "react";
import { useAuth } from "@clerk/react";
import { useLocation, useNavigate } from "react-router-dom";
import type { SuiteId } from "@timeflow/shared";
import { useSuitePreferences } from "../hooks/useSuitePreferences";

type SuiteGateProps = {
  suite: SuiteId;
  children: ReactNode;
};

/** Redirects when onboarding is pending or this suite area is disabled. */
export function SuiteGate({ suite, children }: SuiteGateProps) {
  const { isLoaded, isSignedIn } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const {
    loading,
    needsOnboarding,
    trakEnabled,
    financeEnabled,
    primaryHomePath,
  } = useSuitePreferences();

  useEffect(() => {
    if (!isLoaded || !isSignedIn || loading) return;

    if (needsOnboarding && location.pathname !== "/onboarding") {
      navigate("/onboarding", { replace: true });
      return;
    }

    if (!needsOnboarding && location.pathname === "/onboarding") {
      navigate(primaryHomePath, { replace: true });
      return;
    }

    if (suite === "trak" && !trakEnabled && financeEnabled) {
      navigate("/finance", { replace: true });
      return;
    }

    if (suite === "finance" && !financeEnabled && trakEnabled) {
      navigate("/", { replace: true });
    }
  }, [
    isLoaded,
    isSignedIn,
    loading,
    needsOnboarding,
    location.pathname,
    navigate,
    primaryHomePath,
    suite,
    trakEnabled,
    financeEnabled,
  ]);

  if (!isLoaded || loading) return null;
  if (needsOnboarding && location.pathname !== "/onboarding") return null;
  if (suite === "trak" && !trakEnabled) return null;
  if (suite === "finance" && !financeEnabled) return null;

  return children;
}
