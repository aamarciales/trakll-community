import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  Target,
  Timer,
  Clock,
  Users,
  FolderKanban,
  FileText,
  MoreHorizontal,
  Settings,
  X,
} from "lucide-react";
import { cn } from "../lib/cn";
import { t } from "../lib/i18n";

export type NavItem = {
  to: string;
  label: string;
  end?: boolean;
  icon: typeof Timer;
};

// Labels must be read at render time: module-level constants would capture
// the default catalog before initLanguage() resolves the user's language.
function getPrimaryTabs(): NavItem[] {
  return [
    { to: "/today", label: t.nav.trakll, end: true, icon: Timer },
    { to: "/goals", label: t.nav.goals, icon: Target },
    { to: "/projects", label: t.nav.projects, icon: FolderKanban },
  ];
}

function getMenuLinks(): NavItem[] {
  return [
    { to: "/log", label: t.nav.log, icon: Clock },
    { to: "/invoices", label: t.nav.invoices, icon: FileText },
    { to: "/clients", label: t.nav.clients, icon: Users },
    { to: "/settings", label: t.settings.title, icon: Settings },
  ];
}

/** Desktop sidebar — all routes. */
export function getNavItems(): NavItem[] {
  return [...getPrimaryTabs(), ...getMenuLinks()];
}

function isPrimaryActive(pathname: string, to: string, end?: boolean) {
  if (end) return pathname === to;
  return pathname === to || pathname.startsWith(`${to}/`);
}

function isMenuActive(pathname: string, links: NavItem[]) {
  return links.some(
    (l) => pathname === l.to || pathname.startsWith(`${l.to}/`),
  );
}

export function MobileBottomNav() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const primaryTabs = getPrimaryTabs();
  const menuLinks = getMenuLinks();
  const menuActive = isMenuActive(location.pathname, menuLinks);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  return (
    <>
      <nav
        id="app-bottom-nav"
        className="tf-mobile-nav-float no-print lg:hidden"
        aria-label={t.nav.main}
      >
        <div className="tf-mobile-nav-pill">
          {primaryTabs.map((tab) => {
            const Icon = tab.icon;
            const active = isPrimaryActive(location.pathname, tab.to, tab.end);
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={cn("tf-mobile-nav-tab", active && "on")}
              >
                <Icon
                  className="h-[22px] w-[22px] shrink-0 stroke-[2]"
                  aria-hidden
                />
                <span className="tf-mobile-nav-label">{tab.label}</span>
              </NavLink>
            );
          })}
          <button
            type="button"
            className={cn(
              "tf-mobile-nav-tab",
              (menuOpen || menuActive) && "on",
            )}
            aria-expanded={menuOpen}
            aria-haspopup="dialog"
            onClick={() => setMenuOpen((o) => !o)}
          >
            <MoreHorizontal
              className="h-[22px] w-[22px] shrink-0 stroke-[2]"
              aria-hidden
            />
            <span className="tf-mobile-nav-label">{t.nav.menu}</span>
          </button>
        </div>
      </nav>

      {menuOpen ? (
        <div
          className="tf-mobile-menu-overlay no-print lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={t.nav.menu}
          onClick={() => setMenuOpen(false)}
        >
          <div
            className="tf-mobile-menu-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-bold">{t.nav.menu}</span>
              <button
                type="button"
                className="tf-x hover"
                style={{ width: 32, height: 32, borderRadius: 9 }}
                aria-label={t.common.cancel}
                onClick={() => setMenuOpen(false)}
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <ul className="flex flex-col gap-1">
              {menuLinks.map((link) => {
                const Icon = link.icon;
                return (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      className="hover flex items-center gap-3 rounded-[12px] px-3 py-3 text-[15px] font-semibold"
                      onClick={() => setMenuOpen(false)}
                    >
                      <Icon
                        className="h-[18px] w-[18px] stroke-[2]"
                        aria-hidden
                      />
                      {link.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      ) : null}
    </>
  );
}
