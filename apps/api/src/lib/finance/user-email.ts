import { createClerkClient } from "@clerk/backend";

/** Primary email for invite matching; dev bypass uses x-dev-email header. */
export async function resolveUserEmail(
  env: Env,
  userId: string,
  devEmailHeader?: string | null,
): Promise<string | null> {
  if (env.DEV_AUTH_BYPASS === "true" && devEmailHeader) {
    return devEmailHeader.trim().toLowerCase();
  }
  if (!env.CLERK_SECRET_KEY) return null;
  try {
    const clerk = createClerkClient({ secretKey: env.CLERK_SECRET_KEY });
    const user = await clerk.users.getUser(userId);
    const primary = user.emailAddresses.find(
      (e) => e.id === user.primaryEmailAddressId,
    );
    return (primary?.emailAddress ?? user.emailAddresses[0]?.emailAddress)?.toLowerCase() ?? null;
  } catch {
    return null;
  }
}

/** Clerk user id for an existing account, or null if the email is not registered. */
export async function resolveUserIdByEmail(
  env: Env,
  email: string,
): Promise<string | null> {
  const normalized = email.trim().toLowerCase();
  if (env.DEV_AUTH_BYPASS === "true") {
    if (normalized === "a@test.com") return "user_a";
    if (normalized === "b@test.com") return "user_b";
    return null;
  }
  if (!env.CLERK_SECRET_KEY) return null;
  try {
    const clerk = createClerkClient({ secretKey: env.CLERK_SECRET_KEY });
    const { data } = await clerk.users.getUserList({
      emailAddress: [normalized],
      limit: 1,
    });
    return data[0]?.id ?? null;
  } catch {
    return null;
  }
}

export async function resolveUserDisplayName(
  env: Env,
  userId: string,
): Promise<string> {
  if (env.DEV_AUTH_BYPASS === "true") return userId;
  if (!env.CLERK_SECRET_KEY) return userId;
  try {
    const clerk = createClerkClient({ secretKey: env.CLERK_SECRET_KEY });
    const user = await clerk.users.getUser(userId);
    return (
      [user.firstName, user.lastName].filter(Boolean).join(" ") ||
      user.username ||
      userId
    );
  } catch {
    return userId;
  }
}
