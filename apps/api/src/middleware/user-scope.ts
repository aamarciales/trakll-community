// Helper to read the authenticated user id inside a handler. Every business
// query MUST be scoped by this value — never by an id from the body or URL.
import type { Context } from "hono";
import type { AuthVars } from "./auth";

export function currentUserId(
  c: Context<{ Bindings: Env; Variables: AuthVars }>,
): string {
  const id = c.get("userId");
  if (!id) throw new Error("currentUserId called outside requireAuth");
  return id;
}
