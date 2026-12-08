const TRACK_KEY = "suite:last-track-path";
const FINANCE_KEY = "suite:last-finance-path";

export const TRACK_HOME = "/today";
const FINANCE_DEFAULT = "/finance";

function fullPath(pathname: string, search: string): string {
  return `${pathname}${search}`;
}

/** `/` used to be Track Hoy; that URL is now the suite landing (Finance if primary). */
export function canonicalizeTrackPath(path: string): string {
  if (path === "/" || path.startsWith("/?")) {
    return `${TRACK_HOME}${path.slice(1)}`;
  }
  return path;
}

/** Remember the last path visited within each suite (pathname + search). */
export function rememberSuitePath(pathname: string, search: string) {
  if (pathname.startsWith("/desktop-auth")) return;
  const path = fullPath(pathname, search);
  if (pathname.startsWith("/finance")) {
    sessionStorage.setItem(FINANCE_KEY, path);
  } else {
    sessionStorage.setItem(TRACK_KEY, canonicalizeTrackPath(path));
  }
}

export function lastTrackPath(): string {
  const stored = sessionStorage.getItem(TRACK_KEY) ?? TRACK_HOME;
  return canonicalizeTrackPath(stored);
}

export function lastFinancePath(): string {
  return sessionStorage.getItem(FINANCE_KEY) ?? FINANCE_DEFAULT;
}

/** Persist where we are now, then return the destination for the other suite. */
export function trackSwitchTarget(
  currentPathname: string,
  currentSearch: string,
): string {
  rememberSuitePath(currentPathname, currentSearch);
  return lastTrackPath();
}

export function financeSwitchTarget(
  currentPathname: string,
  currentSearch: string,
): string {
  rememberSuitePath(currentPathname, currentSearch);
  return lastFinancePath();
}
