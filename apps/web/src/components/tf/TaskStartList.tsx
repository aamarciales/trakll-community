import { Pencil, Play } from "lucide-react";
import type { ProjectWithClient, TimeEntry } from "@timeflow/shared";
import { Glyph } from "./Glyph";
import { Segmented } from "./Segmented";
import { formatDurationHuman } from "../../lib/format-display";
import { t } from "../../lib/i18n";

type TaskStartListProps = {
  entries: TimeEntry[];
  projectById: Map<string, ProjectWithClient>;
  onPlay: (entry: TimeEntry) => void;
  onEdit: (entry: TimeEntry) => void;
  disabled?: boolean;
  day: "today" | "yesterday";
  onDayChange: (day: "today" | "yesterday") => void;
};

/** §8.1 — "Empezar una tarea" list with play + edit per row. */
export function TaskStartList({
  entries,
  projectById,
  onPlay,
  onEdit,
  disabled,
  day,
  onDayChange,
}: TaskStartListProps) {
  return (
    <div className="card tf-task-list flex flex-col p-4">
      <div className="mb-3 flex items-center justify-between px-0.5">
        <span className="tf-section-heading">{t.foco.startTask}</span>
        <span className="text-xs text-[var(--ink-3)]">
          {entries.length}{" "}
          {entries.length === 1 ? t.billing.session : t.billing.sessions}
        </span>
      </div>
      <div className="mb-3">
        <Segmented
          value={day}
          onChange={(value) => onDayChange(value as "today" | "yesterday")}
          options={[
            { id: "today", label: t.timer.today },
            { id: "yesterday", label: t.timer.yesterday },
          ]}
        />
      </div>
      <p className="mb-3 text-xs text-[var(--ink-2)]">
        {day === "yesterday" ? t.billing.yesterdayHelp : t.billing.todayHelp}
      </p>
      {entries.length === 0 ? (
        <p className="text-sm text-[var(--ink-3)]">
          {day === "yesterday" ? t.billing.noYesterday : t.billing.noToday}
        </p>
      ) : (
        <ul className="flex flex-col gap-2 lg:scroll lg:min-h-0 lg:flex-1">
          {entries.map((entry) => {
            const project = entry.projectId
              ? projectById.get(entry.projectId)
              : undefined;
            const seconds =
              entry.endedAt != null
                ? Math.floor((entry.endedAt - entry.startedAt) / 1000)
                : 0;

            return (
              <li key={entry.id}>
                <div className="tf-task-row hover flex items-center gap-3 rounded-[14px] bg-[var(--inset)] px-3 py-[11px]">
                  {project ? (
                    <Glyph
                      label={project.name}
                      color={project.color}
                      size={36}
                      radius={11}
                    />
                  ) : (
                    <span
                      className="glyph bg-[var(--bg-2)] text-[var(--ink-3)]"
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 11,
                        fontSize: 14,
                      }}
                    >
                      ?
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[var(--ink)]">
                      {entry.description || "—"}
                    </p>
                    <p className="truncate text-xs text-[var(--ink-2)]">
                      {project ? (
                        <>
                          {project.name} · {project.clientName}
                        </>
                      ) : (
                        t.timer.noProject
                      )}
                    </p>
                  </div>
                  <span className="fig shrink-0 text-[13.5px] font-bold text-[var(--ink-3)]">
                    {formatDurationHuman(seconds)}
                  </span>
                  <button
                    type="button"
                    className="hover flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[9px] disabled:opacity-50"
                    aria-label={t.timer.editEntry}
                    disabled={disabled}
                    onClick={() => onEdit(entry)}
                  >
                    <Pencil
                      className="h-[15px] w-[15px] text-[var(--ink-3)]"
                      strokeWidth={1.9}
                      aria-hidden
                    />
                  </button>
                  <button
                    type="button"
                    className="hover flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--card)] disabled:opacity-50"
                    aria-label={t.timer.start}
                    disabled={disabled}
                    onClick={() => onPlay(entry)}
                  >
                    <Play
                      className="h-[15px] w-[15px] fill-current text-[var(--ink)]"
                      aria-hidden
                    />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
