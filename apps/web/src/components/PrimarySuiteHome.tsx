import { Navigate } from "react-router-dom";
import { useSuitePreferences } from "../hooks/useSuitePreferences";
import { TRACK_HOME } from "../lib/suite-navigation";

/**
 * `/` is the suite landing: Finance-primary users go to the Finance panel.
 * Track Hoy lives at `/today` so the Track sidebar never hits this redirect.
 */
export function PrimarySuiteHome() {
  const { settings } = useSuitePreferences();

  if (settings.primarySuite === "finance") {
    return <Navigate to="/finance" replace />;
  }

  return <Navigate to={TRACK_HOME} replace />;
}
