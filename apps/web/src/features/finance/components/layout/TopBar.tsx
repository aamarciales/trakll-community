import { Landmark } from "lucide-react";
import { MobileShellHeader } from "../../../../components/MobileShellHeader";
import { useT } from "../../../../lib/i18n";

/** Mobile header — shared shell with Trak. */
export function TopBar() {
  const brand = useT().finance.nav.brand;
  return (
    <MobileShellHeader
      settingsTo="/finance/settings"
      brand={
        <div className="pt-brand !mb-0 min-w-0 !p-0">
          <div className="pt-brand-mark">
            <Landmark
              className="h-[17px] w-[17px] text-white"
              strokeWidth={2.1}
              aria-hidden
            />
          </div>
          <span className="pt-brand-name truncate">{brand}</span>
        </div>
      }
    />
  );
}
