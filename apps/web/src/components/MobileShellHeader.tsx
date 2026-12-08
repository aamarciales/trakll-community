import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { UserButton } from "@clerk/react";
import { Settings } from "lucide-react";
import { SuiteSwitch } from "./SuiteSwitch";
import { t } from "../lib/i18n";

type MobileShellHeaderProps = {
  brand: ReactNode;
  settingsTo: string;
};

/** Unified mobile header for Trak and Finance shells. */
export function MobileShellHeader({
  brand,
  settingsTo,
}: MobileShellHeaderProps) {
  return (
    <header className="shell-mobile-header no-print">
      <div className="shell-mobile-header__row">
        <div className="shell-mobile-header__brand">{brand}</div>
        <div className="shell-mobile-header__actions">
          <Link
            to={settingsTo}
            className="shell-icon-btn"
            aria-label={t.settings.title}
          >
            <Settings className="h-4 w-4" strokeWidth={2} aria-hidden />
          </Link>
          <UserButton />
        </div>
      </div>
      <SuiteSwitch className="shell-mobile-header__switch" size="compact" />
    </header>
  );
}
