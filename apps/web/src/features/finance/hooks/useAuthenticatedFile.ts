import { useAuth } from "@clerk/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { devAuthHeaders, isDevAuthBypass } from "../../../lib/dev-auth";

function isProtectedApiFile(path: string): boolean {
  return path.startsWith("/api/finance/files/");
}

/** Fetch a private /api/finance/files/* URL with Clerk JWT and expose a blob URL for <img> / preview. */
export function useAuthenticatedFileUrl(path: string | undefined | null) {
  const { getToken, isLoaded, isSignedIn, userId } = useAuth();
  const tokenGetter = useRef(getToken);
  tokenGetter.current = getToken;
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!path) {
      setUrl(null);
      setLoading(false);
      setError(false);
      return;
    }

    if (!isProtectedApiFile(path)) {
      setUrl(path);
      setLoading(false);
      setError(false);
      return;
    }

    if (!isDevAuthBypass() && (!isLoaded || !isSignedIn)) return;

    let cancelled = false;
    let objectUrl: string | null = null;
    setUrl(null);
    setLoading(true);
    setError(false);
    (async () => {
      try {
        const token = isDevAuthBypass() ? null : await tokenGetter.current();
        if (!token && !isDevAuthBypass()) throw new Error("Missing auth token");

        const response = await fetch(path, {
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...devAuthHeaders(),
          },
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const blob = await response.blob();
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      } catch {
        if (!cancelled) {
          setUrl(null);
          setError(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    // Auth callbacks can change identity between renders; only a new file or
    // session should refetch, especially after a missing file returns 404.
  }, [path, isLoaded, isSignedIn, userId]);

  return { url, loading, error };
}

/** Open a protected file in a new tab (fetches with JWT, then blob URL). */
export function useOpenAuthenticatedFile() {
  const { getToken, isLoaded, isSignedIn } = useAuth();

  return useCallback(
    async (path: string | undefined | null) => {
      if (!path) return;
      if (!isProtectedApiFile(path)) {
        window.open(path, "_blank", "noopener,noreferrer");
        return;
      }
      if (!isDevAuthBypass() && (!isLoaded || !isSignedIn)) return;

      const token = isDevAuthBypass() ? null : await getToken();
      if (!token && !isDevAuthBypass()) return;

      const response = await fetch(path, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...devAuthHeaders(),
        },
      });
      if (!response.ok) return;

      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      window.open(blobUrl, "_blank", "noopener,noreferrer");
    },
    [getToken, isLoaded, isSignedIn],
  );
}
