import { useMemo } from "react";
import { Button } from "../../../components/ui/button";
import { ProjectDot } from "../../../components/ProjectDot";
import { formatDuration } from "../../../lib/money";
import { t } from "../../../lib/i18n";
import { useRunningEntry, useStopTimer } from "../hooks/useTimer";
import { useElapsedSeconds } from "../hooks/useElapsed";
import { useProjects } from "../../projects/hooks/useProjects";
import { cn } from "../../../lib/cn";

type RunningTimerPanelProps = {
  className?: string;
  compact?: boolean;
};

export function RunningTimerPanel({
  className,
  compact,
}: RunningTimerPanelProps) {
  const { data: entry } = useRunningEntry();
  const { data: projects } = useProjects();
  const stop = useStopTimer();

  const running = entry != null && entry.endedAt === null;
  const elapsed = useElapsedSeconds(entry?.startedAt, running, entry?.pausedAt);

  const project = useMemo(
    () => projects?.find((p) => p.id === entry?.projectId),
    [projects, entry?.projectId],
  );

  if (!running || !entry) return null;

  const color = project?.color ?? "#A78BFA";

  if (compact) {
    return (
      <div
        className={cn(
          "flex items-center gap-3 border-b border-lg-line bg-lg-card px-4 py-2",
          className,
        )}
      >
        <span className="relative flex h-2.5 w-2.5 shrink-0">
          <span
            className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
            style={{ backgroundColor: color }}
          />
          <ProjectDot color={color} className="relative" />
        </span>
        <span className="min-w-0 flex-1 truncate text-xs text-lg-ink-2">
          {project?.name ?? t.timer.running}
        </span>
        <span className="font-mono tnum text-lg">
          {formatDuration(elapsed)}
        </span>
        <Button
          type="button"
          variant="primary"
          size="sm"
          disabled={stop.isPending}
          onClick={() => stop.mutate(entry.id)}
        >
          {t.timer.stop}
        </Button>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-card border border-lg-line bg-lg-card p-3",
        className,
      )}
    >
      <div className="flex items-center gap-2">
        <span className="relative flex h-2.5 w-2.5">
          <span
            className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
            style={{ backgroundColor: color }}
          />
          <ProjectDot color={color} className="relative" />
        </span>
        <span className="truncate text-xs text-lg-ink-2">
          {project ? project.name : t.timer.running}
        </span>
      </div>
      <p className="mt-2 font-mono text-2xl tnum">{formatDuration(elapsed)}</p>
      <Button
        type="button"
        variant="primary"
        size="sm"
        className="mt-3 w-full"
        disabled={stop.isPending}
        onClick={() => stop.mutate(entry.id)}
      >
        {t.timer.stop}
      </Button>
    </div>
  );
}
