import { Show } from "@clerk/react";
import { Outlet, useLocation } from "react-router-dom";
import { Timer } from "lucide-react";
import { SignedOutLanding } from "./components/SignedOutLanding";
import { SuiteAuthTicket } from "./features/auth/SuiteAuthTicket";
import { DesktopWindowChrome } from "./components/DesktopWindowChrome";
import { AppSidebar } from "./components/AppSidebar";
import { MobileBottomNav } from "./components/AppNav";
import { MobileShellHeader } from "./components/MobileShellHeader";
import { SuitePathMemory } from "./components/SuitePathMemory";
import { SuiteGate } from "./components/SuiteGate";
import { CommandPaletteProvider } from "./components/CommandPalette";
import { RunningTimerMobileStrip } from "./features/timer/components/RunningTimerMobileStrip";
import { t } from "./lib/i18n";
import "./styles/workspace.css";

/** App shell — tf-stage + tf-frame (§5). */
export function AppLayout() {
  const { pathname } = useLocation();
  const modalOpen = false; // pages set dim via local state when needed
  const hasTicket = new URLSearchParams(window.location.search).has("ticket");

  return (
    <CommandPaletteProvider>
      <SuiteAuthTicket />
      <Show when="signed-out">{hasTicket ? null : <SignedOutLanding />}</Show>
      <Show when="signed-in">
        <SuitePathMemory />
        <DesktopWindowChrome />
        <SuiteGate suite="trak">
          <div className="tf-stage">
            <div className="tf-frame">
              <AppSidebar />

              <div
                className={`tf-main min-h-0 ${modalOpen ? "tf-dimmed" : ""}`}
              >
                <MobileShellHeader
                  settingsTo="/settings"
                  brand={
                    <div className="tf-brand !mb-0 min-w-0 !p-0">
                      <div className="mark">
                        <Timer
                          width={17}
                          height={17}
                          color="#fff"
                          strokeWidth={2.1}
                          aria-hidden
                        />
                      </div>
                      <span className="name">{t.brand}</span>
                    </div>
                  }
                />
                <RunningTimerMobileStrip />
                <main
                  key={pathname}
                  className="flex min-h-0 flex-1 flex-col overflow-x-hidden pb-[calc(5.75rem+env(safe-area-inset-bottom))] lg:overflow-hidden lg:pb-0"
                >
                  <div className="tf-workspace">
                    <Outlet />
                  </div>
                </main>
              </div>
            </div>
            <MobileBottomNav />
          </div>
        </SuiteGate>
      </Show>
    </CommandPaletteProvider>
  );
}
