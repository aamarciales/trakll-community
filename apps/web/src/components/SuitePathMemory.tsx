import { useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";
import { rememberSuitePath } from "../lib/suite-navigation";

/** Persists the current route per suite so Track ↔ Finance switch restores context. */
export function SuitePathMemory() {
  const { pathname, search } = useLocation();

  useLayoutEffect(() => {
    rememberSuitePath(pathname, search);
  }, [pathname, search]);

  return null;
}
