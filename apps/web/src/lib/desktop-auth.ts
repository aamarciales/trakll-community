const DESKTOP_MODE_KEY = "trakll.desktop";
const NATIVE_PLATFORM_KEY = "trakll.nativePlatform";
const DESKTOP_APP_CLASS = "is-desktop-app";
const ANDROID_APP_CLASS = "is-android-app";

function isTauriAndroidWebView(): boolean {
  return (
    typeof window !== "undefined" &&
    "__TAURI__" in window &&
    /Android/i.test(navigator.userAgent)
  );
}

/** Persist native shell mode from URL params (desktop=1 or native=android). */
export function rememberNativePlatform() {
  const params = new URLSearchParams(window.location.search);

  if (params.get("native") === "android") {
    window.localStorage.setItem(NATIVE_PLATFORM_KEY, "android");
  }
  if (params.get("desktop") === "1") {
    window.localStorage.setItem(DESKTOP_MODE_KEY, "1");
  }
  if (isTauriAndroidWebView()) {
    window.localStorage.setItem(NATIVE_PLATFORM_KEY, "android");
  }

  document.documentElement.classList.toggle(ANDROID_APP_CLASS, isAndroidMode());
  document.documentElement.classList.toggle(DESKTOP_APP_CLASS, isDesktopMode());
}

/** @deprecated Use rememberNativePlatform */
export const rememberDesktopMode = rememberNativePlatform;

export function isAndroidMode() {
  return (
    window.localStorage.getItem(NATIVE_PLATFORM_KEY) === "android" ||
    isTauriAndroidWebView()
  );
}

export function isDesktopMode() {
  return window.localStorage.getItem(DESKTOP_MODE_KEY) === "1";
}

export function isNativeMode() {
  return isDesktopMode() || isAndroidMode();
}

/** Append native shell query params for same-window suite navigation. */
export function withNativeParam(rawUrl: string): string {
  const url = new URL(rawUrl);
  if (isAndroidMode()) {
    url.searchParams.set("native", "android");
  } else if (isDesktopMode()) {
    url.searchParams.set("desktop", "1");
  }
  return url.toString();
}

/** Append ?desktop=1 when running inside the Mac app (same-window suite navigation). */
export function withDesktopParam(rawUrl: string): string {
  return withNativeParam(rawUrl);
}

export function homePathWithNativeParams(): string {
  if (isAndroidMode()) return "/?native=android";
  if (isDesktopMode()) return "/?desktop=1";
  return "/";
}

export function patrimonioSuiteLinkProps(rawUrl: string) {
  if (isNativeMode()) {
    return { href: withNativeParam(rawUrl) };
  }
  return {
    href: rawUrl,
    target: "_blank" as const,
    rel: "noopener noreferrer",
  };
}

/** Issue a Clerk sign-in ticket and open Patrimonio with the same session. */
export async function buildPatrimonioSuiteUrl(
  rawUrl: string,
  bearerToken: string | null,
): Promise<string> {
  const url = new URL(withNativeParam(rawUrl));

  if (!isNativeMode()) {
    return url.toString();
  }

  const response = await fetch("/api/desktop-auth/sign-in-token", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {}),
    },
  });
  if (!response.ok) {
    throw new Error("Failed to create suite sign-in token");
  }
  const body = (await response.json()) as { token: string };
  url.searchParams.set("ticket", body.token);
  return url.toString();
}

/** Open system browser for Clerk OAuth (Google blocks embedded WebViews). */
export async function openDesktopBrowserSignIn() {
  const url = new URL("/desktop-auth/callback", window.location.origin);
  url.searchParams.set("from", isAndroidMode() ? "android" : "desktop");

  try {
    const { openUrl } = await import("@tauri-apps/plugin-opener");
    await openUrl(url.toString());
  } catch {
    window.open(url.toString(), "_blank", "noopener,noreferrer");
  }
}
