import { Show } from "@clerk/react";
import { Outlet, useLocation } from "react-router-dom";
import { TooltipProvider } from "@finance/components/ui/tooltip";
import { SignedOutLanding } from "@finance/components/auth/SignedOutLanding";
import { DesktopWindowChrome } from "../../components/DesktopWindowChrome";
import { Sidebar } from "@finance/components/layout/Sidebar";
import { TopBar } from "@finance/components/layout/TopBar";
import { MobileNav } from "@finance/components/layout/MobileNav";
import { SuitePathMemory } from "../../components/SuitePathMemory";
import { SuiteGate } from "../../components/SuiteGate";
import { useAutoDetectCurrency } from "@finance/hooks/useAutoDetectCurrency";
import "@finance/styles/finance.css";
import "@finance/styles/workspace.css";

/** Finance area shell — lazy-loaded with /finance/* routes. */
export function FinanceLayout() {
  return (
    <TooltipProvider>
      <Show when="signed-out">
        <SignedOutLanding />
      </Show>
      <Show when="signed-in">
        <FinanceShell />
      </Show>
    </TooltipProvider>
  );
}

function FinanceShell() {
  useAutoDetectCurrency();
  const { pathname } = useLocation();
  const isSettings = pathname === "/finance/settings";

  return (
    <>
      <SuitePathMemory />
      <DesktopWindowChrome />
      <SuiteGate suite="finance">
        <div className="pt-stage min-h-dvh w-full bg-bg text-text">
          <div className="pt-frame flex w-full">
            <Sidebar />

            <div className="pt-main flex min-h-0 min-w-0 flex-1 flex-col">
              <TopBar />
              <main className="flex min-h-0 flex-1 flex-col overflow-hidden pb-[calc(5.75rem+env(safe-area-inset-bottom))] lg:pb-0">
                {isSettings ? (
                  <div className="pt-settings-workspace flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                    <Outlet />
                  </div>
                ) : (
                  <div key={pathname} className="pt-body scroll min-h-0 flex-1">
                    <div className="pt-workspace">
                      <Outlet />
                    </div>
                  </div>
                )}
              </main>
            </div>
          </div>

          <MobileNav />
        </div>
      </SuiteGate>
    </>
  );
}
