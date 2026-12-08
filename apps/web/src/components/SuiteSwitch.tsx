import type { CSSProperties } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { SuiteId } from "@timeflow/shared";
import { cn } from "../lib/cn";
import {
  financeSwitchTarget,
  trackSwitchTarget,
} from "../lib/suite-navigation";
import { useSuitePreferences } from "../hooks/useSuitePreferences";
import { t } from "../lib/i18n";

type SuiteSwitchProps = {
  className?: string;
  size?: "default" | "compact";
};

/** Track ↔ Finance area switcher — restores last route per suite on switch. */
export function SuiteSwitch({ className, size = "default" }: SuiteSwitchProps) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { showSuiteSwitch, primarySuite } = useSuitePreferences();
  const activeSuite: SuiteId = pathname.startsWith("/finance")
    ? "finance"
    : "trak";

  if (!showSuiteSwitch) return null;

  const secondarySuite: SuiteId =
    primarySuite === "finance" ? "trak" : "finance";
  const orderedSuites: SuiteId[] = [primarySuite, secondarySuite];
  const activeIndex = orderedSuites.indexOf(activeSuite);

  const labels: Record<SuiteId, string> = {
    trak: t.suite.track,
    finance: t.suite.finance,
  };

  function goTo(suite: SuiteId) {
    if (suite === activeSuite) return;
    const target =
      suite === "trak"
        ? trackSwitchTarget(pathname, search)
        : financeSwitchTarget(pathname, search);
    navigate(target);
  }

  return (
    <div
      className={cn(
        "suite-switch",
        size === "compact" && "suite-switch--compact",
        className,
      )}
      style={{ "--switch-index": activeIndex } as CSSProperties}
      role="tablist"
      aria-label={t.suite.toggleLabel}
    >
      <div className="suite-switch-thumb" aria-hidden />
      {orderedSuites.map((suite) => (
        <button
          key={suite}
          type="button"
          role="tab"
          aria-selected={suite === activeSuite}
          className={cn("suite-switch-opt", suite === activeSuite && "active")}
          onClick={() => goTo(suite)}
        >
          {labels[suite]}
        </button>
      ))}
    </div>
  );
}
