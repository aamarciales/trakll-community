import { useEffect, useState, type CSSProperties } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { MoreHorizontal, X } from "lucide-react";
import { cn } from "@finance/lib/utils";
import { useSettings } from "@finance/hooks/useSettings";
import { isTitheEnabled } from "@finance/lib/tithe";
import { useT } from "../../../../lib/i18n";
import { getMobileMenuLinks, getPrimaryMobileTabs } from "./nav-items";

function isPrimaryActive(pathname: string, to: string, end?: boolean) {
  if (end) return pathname === to;
  return pathname === to || pathname.startsWith(`${to}/`);
}

/** Vite/LightningCSS drops unprefixed backdrop-filter from index.css; inline keeps both (trakll tf.css keeps both). */
const MOBILE_NAV_PILL_GLASS: CSSProperties = {
  backdropFilter: "blur(24px) saturate(180%)",
  WebkitBackdropFilter: "blur(24px) saturate(180%)",
};

function isMenuActive(
  pathname: string,
  links: ReturnType<typeof getMobileMenuLinks>,
) {
  return links.some(
    (l) => pathname === l.to || pathname.startsWith(`${l.to}/`),
  );
}

/** Floating glass pill bottom nav — mirrors trakll mobile pattern. */
export function MobileNav() {
  const t = useT();
  const f = t.finance;
  const { settings } = useSettings();
  const titheEnabled = isTitheEnabled(settings);
  const primaryTabs = getPrimaryMobileTabs(t);
  const mobileMenuLinks = getMobileMenuLinks(t, { titheEnabled });
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuActive = isMenuActive(location.pathname, mobileMenuLinks);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  return (
    <>
      <nav
        id="app-bottom-nav"
        className="pt-mobile-nav-float lg:hidden"
        aria-label={f.nav.mainNav}
      >
        <div className="pt-mobile-nav-pill" style={MOBILE_NAV_PILL_GLASS}>
          {primaryTabs.map((tab) => {
            const Icon = tab.icon;
            const active = isPrimaryActive(location.pathname, tab.to, tab.end);
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={cn("pt-mobile-nav-tab", active && "on")}
              >
                <Icon
                  className="h-[22px] w-[22px] shrink-0 stroke-[2]"
                  aria-hidden
                />
                <span className="pt-mobile-nav-label">{tab.label}</span>
              </NavLink>
            );
          })}
          <button
            type="button"
            className={cn(
              "pt-mobile-nav-tab",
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
            <span className="pt-mobile-nav-label">{t.finance.nav.more}</span>
          </button>
        </div>
      </nav>

      {menuOpen ? (
        <div
          className="pt-mobile-menu-overlay lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={f.nav.moreOptions}
          onClick={() => setMenuOpen(false)}
        >
          <div
            className="pt-mobile-menu-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-bold">{t.finance.nav.more}</span>
              <button
                type="button"
                className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-border bg-surface text-text-muted hover:bg-surface-2"
                aria-label={f.nav.close}
                onClick={() => setMenuOpen(false)}
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <ul className="flex flex-col gap-1">
              {mobileMenuLinks.map((link) => {
                const Icon = link.icon;
                return (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      className="flex items-center gap-3 rounded-[12px] px-3 py-3 text-[15px] font-semibold hover:bg-surface-2"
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
