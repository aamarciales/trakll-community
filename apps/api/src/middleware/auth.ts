import { createMiddleware } from "hono/factory";
import { verifyToken } from "@clerk/backend";

// Verifies the Clerk session token (Authorization: Bearer <token>) and puts the
// user id on the context. No org / RBAC — single user. See docs/03-architecture.md.
export type AuthVars = { userId: string };

export const requireAuth = createMiddleware<{
  Bindings: Env;
  Variables: AuthVars;
}>(async (c, next) => {
  // Local dev only — never set DEV_AUTH_BYPASS in production wrangler vars.
  if (c.env.DEV_AUTH_BYPASS === "true") {
    const devUser = c.req.header("x-dev-user");
    if (devUser) {
      c.set("userId", devUser);
      await next();
      return;
    }
  }

  const header = c.req.header("Authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) {
    return c.json(
      { error: { code: "unauthorized", message: "Missing token" } },
      401,
    );
  }
  try {
    if (!c.env.APP_BASE_URL) {
      return c.json({ error: { code: "unconfigured", message: "Set APP_BASE_URL for sign-in" } }, 503);
    }
    const origin = new URL(c.env.APP_BASE_URL).origin;
    const localOrigins = ["http://localhost:5173", "http://127.0.0.1:5173"];
    const claims = await verifyToken(token, {
      secretKey: c.env.CLERK_SECRET_KEY,
      authorizedParties: localOrigins.includes(origin) ? localOrigins : [origin],
      // jwtKey: c.env.CLERK_JWT_KEY, // optional: networkless verification
    });
    if (!claims.sub) {
      return c.json(
        { error: { code: "unauthorized", message: "Invalid token" } },
        401,
      );
    }
    c.set("userId", claims.sub);
    await next();
  } catch {
    return c.json(
      { error: { code: "unauthorized", message: "Invalid token" } },
      401,
    );
  }
});
