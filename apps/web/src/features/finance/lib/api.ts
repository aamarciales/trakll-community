import { useAuth, useClerk } from "@clerk/react";
import { useMemo } from "react";
import { ApiError, createApi } from "../../../lib/api-client";
import { isDevAuthBypass } from "../../../lib/dev-auth";

export { ApiError };

// Finance API client — same HTTP transport as Trak (lib/api-client), with
// Finance's own base path, flat `{error}` response shape, auth-readiness
// guards, and sign-out on 401.
export function useApi() {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const { signOut } = useClerk();

  return useMemo(() => {
    const api = createApi(
      async () => {
        if (isDevAuthBypass()) return null;
        if (!isLoaded) throw new ApiError("AUTH_NOT_READY", 0);
        if (!isSignedIn) throw new ApiError("AUTH_SIGNED_OUT", 0);
        const token = await getToken();
        if (!token) throw new ApiError("AUTH_NO_TOKEN", 0);
        return token;
      },
      {
        base: "/api/finance",
        buildError: (res, body) => {
          if (res.status === 401) {
            void signOut();
            return new ApiError("Invalid session. Sign in again.", 401);
          }
          const message =
            (body as { error?: string } | null)?.error ||
            `Error ${res.status}: ${res.statusText}`;
          return new ApiError(message, res.status);
        },
      },
    );
    return {
      get: api.get,
      post: api.post,
      patch: api.patch,
      put: api.put,
      delete: api.del,
      upload: api.upload,
    };
  }, [getToken, isLoaded, isSignedIn, signOut]);
}
