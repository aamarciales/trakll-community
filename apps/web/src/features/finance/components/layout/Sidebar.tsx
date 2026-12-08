import { NavLink, useNavigate } from "react-router-dom";
import { Landmark } from "lucide-react";
import { useUser } from "@clerk/react";
import { FinanceSuiteToggle } from "@finance/components/SuiteToggle";
import { useSettings } from "@finance/hooks/useSettings";
import { isTitheEnabled } from "@finance/lib/tithe";
import { useT } from "../../../../lib/i18n";
import { getFinanceNavSections } from "./nav-items";
import { TRMFooter } from "./TRMFooter";

export function Sidebar() {
  const t = useT();
  const f = t.finance;
  const { settings } = useSettings();
  const navSections = getFinanceNavSections(t, {
    titheEnabled: isTitheEnabled(settings),
  });
  const { user } = useUser();
  const navigate = useNavigate();

  const displayName =
    user?.fullName ??
    user?.primaryEmailAddress?.emailAddress?.split("@")[0] ??
    f.common.user;
  const email = user?.primaryEmailAddress?.emailAddress ?? "";

  return (
    <aside className="pt-side" aria-label={f.nav.mainNav}>
      <FinanceSuiteToggle className="mb-3 w-full" />

      <div className="pt-brand">
        <div className="pt-brand-mark">
          <Landmark
            className="h-[17px] w-[17px] text-white"
            strokeWidth={2.1}
            aria-hidden
          />
        </div>
        <span className="pt-brand-name">{f.nav.brand}</span>
      </div>

      {navSections.map((section) => (
        <div key={section.label} className="pt-nav-section">
          <div className="pt-nav-section-label">{section.label}</div>
          <nav className="pt-nav">
            {section.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => (isActive ? "on" : undefined)}
                >
                  <Icon
                    className="ic h-[18px] w-[18px] shrink-0"
                    strokeWidth={1.9}
                    aria-hidden
                  />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>
        </div>
      ))}

      <div className="pt-spacer" />

      <TRMFooter className="mt-3" />

      <button
        type="button"
        className="pt-profile mt-3"
        onClick={() => navigate("/finance/settings")}
      >
        {user?.imageUrl ? (
          <img src={user.imageUrl} alt="" />
        ) : (
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-3 text-sm font-bold text-text-muted"
            aria-hidden
          >
            {displayName.charAt(0).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <div className="nm">{displayName}</div>
          {email ? <div className="em">{email}</div> : null}
        </div>
      </button>
    </aside>
  );
}
