import { useNavigate } from "react-router-dom";
import { Button } from "../../../components/ui/button";
import { ProjectDot } from "../../../components/ProjectDot";
import { formatDuration } from "../../../lib/money";
import { t } from "../../../lib/i18n";
import { cn } from "../../../lib/cn";
import {
  useRunningActivityEntry,
  useStopActivityTimer,
} from "../hooks/useGoals";
import { useElapsedSeconds } from "../../timer/hooks/useElapsed";

type RunningActivityPanelProps = {
  className?: string;
  compact?: boolean;
};

export function RunningActivityPanel({
  className,
  compact,
}: RunningActivityPanelProps) {
  const navigate = useNavigate();
  const { data: entry } = useRunningActivityEntry();
  const stop = useStopActivityTimer();

  const running = entry != null && entry.endedAt === null;
  const elapsed = useElapsedSeconds(entry?.startedAt, running, entry?.pausedAt);

  const color = entry?.activityColor ?? "#8B6DD0";

  if (!running || !entry) return null;

  if (compact) {
    return (
      <div
        className={cn(
          "flex items-center gap-3 border-b border-lg-line bg-lg-card px-4 py-2",
          className,
        )}
        onClick={() => navigate("/goals")}
        onKeyDown={(e) => {
          if (e.key === "Enter") navigate("/goals");
        }}
        role="button"
        tabIndex={0}
      >
        <span className="relative flex h-2.5 w-2.5 shrink-0">
          <span
            className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
            style={{ backgroundColor: color }}
          />
          <ProjectDot color={color} className="relative" />
        </span>
        <span className="min-w-0 flex-1 truncate text-xs text-lg-ink-2">
          {entry.activityName} · {t.goals.runningPersonal}
        </span>
        <span className="font-mono tnum text-lg">
          {formatDuration(elapsed)}
        </span>
        <Button
          type="button"
          variant="primary"
          size="sm"
          disabled={stop.isPending}
          onClick={(e) => {
            e.stopPropagation();
            stop.mutate(entry.id);
          }}
        >
          {t.timer.stop}
        </Button>
      </div>
    );
  }

  return null;
}
