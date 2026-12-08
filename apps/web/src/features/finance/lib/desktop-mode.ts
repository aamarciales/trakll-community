import {
  isAndroidMode,
  isDesktopMode,
  rememberDesktopMode,
  rememberNativePlatform,
  isNativeMode,
} from "../../../lib/desktop-auth";

export {
  rememberDesktopMode,
  rememberNativePlatform,
  isAndroidMode,
  isDesktopMode,
  isNativeMode,
};

/** Append native shell query params for in-app navigation. */
export function withNativeParam(rawUrl: string): string {
  const url = new URL(rawUrl, window.location.origin);
  if (isAndroidMode()) {
    url.searchParams.set("native", "android");
  } else if (isDesktopMode()) {
    url.searchParams.set("desktop", "1");
  }
  return url.pathname + url.search + url.hash;
}

export function homePathWithNativeParams(): string {
  if (isAndroidMode()) return "/finance?native=android";
  if (isDesktopMode()) return "/finance?desktop=1";
  return "/finance";
}

/** Legacy WebView camera preview — fallback when native camera plugin is unavailable. */
export function shouldUseWebCameraFallback() {
  return isAndroidMode();
}
