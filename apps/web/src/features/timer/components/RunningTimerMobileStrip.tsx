import { useLocation } from "react-router-dom";
import { RunningTimerPanel } from "./RunningTimerPanel";
import { RunningActivityPanel } from "../../goals/components/RunningActivityPanel";
import { TRACK_HOME } from "../../../lib/suite-navigation";

/** Mobile strip for whichever timer is running (work or personal). */
export function RunningTimerMobileStrip() {
  const location = useLocation();
  const onWorkHome = location.pathname === TRACK_HOME;
  const onGoalsHome = location.pathname === "/goals";

  return (
    <>
      {!onWorkHome ? <RunningTimerPanel compact className="lg:hidden" /> : null}
      {!onGoalsHome ? (
        <RunningActivityPanel compact className="lg:hidden" />
      ) : null}
    </>
  );
}
