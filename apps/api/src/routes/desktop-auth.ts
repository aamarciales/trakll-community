import { Hono } from "hono";
import { createClerkClient } from "@clerk/backend";
import type { DesktopSignInTokenResponse } from "@timeflow/shared";
import { requireAuth, type AuthVars } from "../middleware/auth";
import { currentUserId } from "../middleware/user-scope";

const desktopAuth = new Hono<{ Bindings: Env; Variables: AuthVars }>();

desktopAuth.use("*", requireAuth);

desktopAuth.post("/sign-in-token", async (c) => {
  const clerk = createClerkClient({ secretKey: c.env.CLERK_SECRET_KEY });
  const token = await clerk.signInTokens.createSignInToken({
    userId: currentUserId(c),
    expiresInSeconds: 120,
  });
  return c.json({ token: token.token } satisfies DesktopSignInTokenResponse);
});

export default desktopAuth;
