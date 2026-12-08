// Thin fetch wrapper that attaches the Clerk session token. Feature api.ts files
// call these; types come from @timeflow/shared. See docs/04-conventions.md.
// This is the single HTTP transport for the suite: Finance's useApi
// (@finance/lib/api) wraps it with its own base path and error shape.
import { devAuthHeaders, isDevAuthBypass } from "./dev-auth";

const BASE = import.meta.env.VITE_API_BASE_URL ?? "/api";

type TokenGetter = () => Promise<string | null>;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

type CreateApiOptions = {
  /** Base path; defaults to the Trak API root. */
  base?: string;
  /** Map a failed response to the Error to throw (lets Finance keep its flat `{error}` shape + 401 sign-out). */
  buildError?: (res: Response, body: unknown) => Error;
};

export function createApi(
  getToken: TokenGetter,
  options: CreateApiOptions = {},
) {
  const base = options.base ?? BASE;
  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const token = await getToken();
    const isFormData = init.body instanceof FormData;
    const res = await fetch(`${base}${path}`, {
      ...init,
      headers: {
        ...(!isFormData ? { "Content-Type": "application/json" } : {}),
        ...(token && !isDevAuthBypass()
          ? { Authorization: `Bearer ${token}` }
          : {}),
        ...devAuthHeaders(),
        ...init.headers,
      },
    });
    if (!res.ok) {
      const body: unknown = await res.json().catch(() => null);
      if (options.buildError) throw options.buildError(res, body);
      const message =
        (body as { error?: { message?: string } } | null)?.error?.message ??
        `Request failed (${res.status})`;
      throw new ApiError(message, res.status);
    }
    return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
  }
  return {
    get: <T>(p: string) => request<T>(p),
    post: <T>(p: string, body?: unknown) =>
      request<T>(p, {
        method: "POST",
        body: body ? JSON.stringify(body) : undefined,
      }),
    patch: <T>(p: string, body?: unknown) =>
      request<T>(p, {
        method: "PATCH",
        body: body ? JSON.stringify(body) : undefined,
      }),
    put: <T>(p: string, body?: unknown) =>
      request<T>(p, {
        method: "PUT",
        body: body ? JSON.stringify(body) : undefined,
      }),
    del: <T>(p: string) => request<T>(p, { method: "DELETE" }),
    upload: <T>(p: string, body: FormData) =>
      request<T>(p, { method: "POST", body }),
  };
}

export type Api = ReturnType<typeof createApi>;
