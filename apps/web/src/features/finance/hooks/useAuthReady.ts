import { useAuth } from "@clerk/react";
import { isDevAuthBypass } from "../../../lib/dev-auth";

/** True once Clerk finished loading and the user has an active session. */
export function useAuthReady(): boolean {
  const { isLoaded, isSignedIn } = useAuth();
  if (isDevAuthBypass()) return true;
  return isLoaded && isSignedIn;
}
