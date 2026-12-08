import { Play } from "lucide-react";
import type { ProjectWithClient, TimeEntry } from "@timeflow/shared";
import { ProjectLetterAvatar } from "./ProjectLetterAvatar";
import { formatDurationShort } from "../../../lib/format-display";
import { t } from "../../../lib/i18n";

type SwitchListProps = {
  entries: TimeEntry[];
  excludeEntryId?: string | null;
  projectById: Map<string, ProjectWithClient>;
  onPick: (entry: TimeEntry) => void;
  disabled?: boolean;
};

/** Stacked "Cambiar a" card — active task excluded. */
export function SwitchList({
  entries,
  excludeEntryId,
  projectById,
  onPick,
  disabled,
}: SwitchListProps) {
  const tasks = entries.filter((e) => e.id !== excludeEntryId);

  return (
    <div className="card flex min-h-0 flex-1 flex-col p-4 lg:min-h-[200px]">
      <div className="mb-3 flex items-center justify-between px-0.5">
        <span className="lg-eyebrow text-[10.5px]">{t.foco.switchTasks}</span>
        <span className="text-xs text-lg-ink-3">
          {tasks.length} {t.foco.tasks}
        </span>
      </div>

      {tasks.length === 0 ? (
        <p className="text-sm text-lg-ink-3">{t.timer.empty}</p>
      ) : (
        <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
          {tasks.map((entry) => {
            const project = entry.projectId
              ? projectById.get(entry.projectId)
              : undefined;
            const seconds =
              entry.endedAt != null
                ? Math.floor((entry.endedAt - entry.startedAt) / 1000)
                : 0;

            return (
              <li key={entry.id}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onPick(entry)}
                  className="lg-hover flex w-full items-center gap-3 rounded-[14px] bg-lg-inset px-3 py-[11px] text-left disabled:opacity-50"
                >
                  {project ? (
                    <ProjectLetterAvatar
                      name={project.name}
                      color={project.color}
                    />
                  ) : (
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-lg-bg-2 text-sm font-bold text-lg-ink-3">
                      ?
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-lg-ink">
                      {entry.description || "—"}
                    </p>
                    <p className="truncate text-xs text-lg-ink-2">
                      {project ? (
                        <>
                          {project.name} · {project.clientName}
                        </>
                      ) : (
                        t.timer.noProject
                      )}
                    </p>
                  </div>
                  <span className="tnum shrink-0 text-[13.5px] font-bold text-lg-ink-3">
                    {formatDurationShort(seconds)}
                  </span>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-lg-line bg-lg-card">
                    <Play
                      className="h-[15px] w-[15px] fill-current text-lg-ink"
                      aria-hidden
                    />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
