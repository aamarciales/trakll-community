import { CheckSquare, Pencil, Square, Trash2 } from "lucide-react";
import type { ActivityEntryWithActivity } from "@timeflow/shared";
import { getNumberLocale } from "../../../lib/locale";
import { Glyph } from "../../../components/tf/Glyph";
import { formatDurationShort } from "../../../lib/format-display";
import { t } from "../../../lib/i18n";
import { formatZonedWeekdayDate } from "../../../lib/zoned-calendar";

export function ActivityDayGroup({
  timeZone,
  entries,
  selectMode,
  selectedIds,
  onToggleSelect,
  onEdit,
  onDelete,
}: {
  dayKey: string;
  timeZone: string;
  entries: ActivityEntryWithActivity[];
  selectMode: boolean;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onEdit: (entry: ActivityEntryWithActivity) => void;
  onDelete: (entry: ActivityEntryWithActivity) => void;
}) {
  const labelMs = entries[0]?.startedAt ?? Date.now();
  const dayLabel = formatZonedWeekdayDate(labelMs, timeZone, getNumberLocale());
  const daySeconds = entries.reduce(
    (s, e) => s + Math.floor((e.endedAt! - e.startedAt) / 1000),
    0,
  );

  return (
    <section>
      <div className="tf-log-group-heading flex items-baseline justify-between gap-2 px-1 pb-2.5">
        <h2 className="min-w-0 truncate text-sm font-bold capitalize text-[var(--ink)]">
          {dayLabel}
        </h2>
        <span className="fig shrink-0 text-[13px] font-bold text-[var(--ink-2)]">
          {formatDurationShort(daySeconds)}
        </span>
      </div>
      <div className="card p-1.5">
        {entries.map((entry, i) => (
          <ActivityLogRow
            key={entry.id}
            entry={entry}
            showDivider={i > 0}
            selectMode={selectMode}
            selected={selectedIds.has(entry.id)}
            onToggleSelect={() => onToggleSelect(entry.id)}
            onEdit={() => onEdit(entry)}
            onDelete={() => onDelete(entry)}
          />
        ))}
      </div>
    </section>
  );
}

function ActivityLogRow({
  entry,
  showDivider,
  selectMode,
  selected,
  onToggleSelect,
  onEdit,
  onDelete,
}: {
  entry: ActivityEntryWithActivity;
  showDivider: boolean;
  selectMode: boolean;
  selected: boolean;
  onToggleSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const seconds = Math.floor((entry.endedAt! - entry.startedAt) / 1000);

  return (
    <>
      {showDivider ? (
        <div className="mx-3.5 h-px bg-[var(--line)]" aria-hidden />
      ) : null}
      <div className="tf-log-row hover flex items-center gap-2.5 rounded-[14px] px-3.5 py-3 sm:gap-3.5">
        {selectMode ? (
          <button
            type="button"
            className="tf-x hover shrink-0"
            style={{ width: 32, height: 32, borderRadius: 9 }}
            aria-label={selected ? t.log.cancelSelect : t.log.select}
            aria-pressed={selected}
            onClick={onToggleSelect}
          >
            {selected ? (
              <CheckSquare
                className="h-[16px] w-[16px] text-[var(--ink)]"
                strokeWidth={2}
                aria-hidden
              />
            ) : (
              <Square
                className="h-[16px] w-[16px] text-[var(--ink-3)]"
                strokeWidth={2}
                aria-hidden
              />
            )}
          </button>
        ) : null}
        <Glyph
          label={entry.activityName}
          color={entry.activityColor}
          size={34}
          radius={10}
        />
        <div className="tf-log-description min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">
            {entry.description || entry.activityName}
          </p>
          <p className="truncate text-xs text-[var(--ink-2)]">
            {entry.activityName}
          </p>
        </div>
        <span className="tf-log-duration fig w-12 shrink-0 text-right text-sm font-bold sm:w-16">
          {formatDurationShort(seconds)}
        </span>
        {!selectMode ? (
          <div className="tf-log-actions flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              className="tf-x hover"
              style={{ width: 32, height: 32, borderRadius: 9 }}
              aria-label={t.goals.editEntry}
              onClick={onEdit}
            >
              <Pencil
                className="h-[15px] w-[15px] text-[var(--ink-2)]"
                strokeWidth={1.9}
                aria-hidden
              />
            </button>
            <button
              type="button"
              className="tf-x hover"
              style={{ width: 32, height: 32, borderRadius: 9 }}
              aria-label={t.timer.deleteEntry}
              onClick={onDelete}
            >
              <Trash2
                className="h-[15px] w-[15px] text-[var(--stop)]"
                strokeWidth={1.9}
                aria-hidden
              />
            </button>
          </div>
        ) : null}
      </div>
    </>
  );
}
