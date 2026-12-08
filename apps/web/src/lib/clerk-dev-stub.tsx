import type { ReactNode } from "react";

const DEV_USER_ID = import.meta.env.VITE_DEV_USER_ID ?? "user_dev_local";
const DEV_EMAIL = import.meta.env.VITE_DEV_USER_EMAIL ?? "dev@local.test";

/** Minimal Clerk stand-in for local dev without a Clerk instance. */
export function ClerkProvider({ children }: { children: ReactNode }) {
  return children;
}

export function Show({
  when,
  children,
}: {
  when: "signed-in" | "signed-out";
  children: ReactNode;
}) {
  if (when === "signed-in") return children;
  return null;
}

export function useAuth() {
  return {
    isLoaded: true,
    isSignedIn: true,
    userId: DEV_USER_ID,
    getToken: async () => null,
  };
}

export function useUser() {
  return {
    isLoaded: true,
    user: {
      id: DEV_USER_ID,
      fullName: "Dev Local",
      imageUrl: null,
      primaryEmailAddress: { emailAddress: DEV_EMAIL },
    },
  };
}

export function useClerk() {
  return {
    signOut: async () => {
      window.location.reload();
    },
  };
}

export function useSignIn() {
  return {
    isLoaded: true,
    signIn: null,
    setActive: async () => undefined,
  };
}

export function UserButton() {
  return (
    <span
      className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-200 text-xs font-semibold"
      title="Dev user (no Clerk)"
    >
      D
    </span>
  );
}

export function SignIn() {
  return null;
}

export function SignUp() {
  return null;
}
