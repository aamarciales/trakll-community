import { CheckSquare, Copy, Pencil, Square, Trash2 } from "lucide-react";
import type { ProjectWithClient, TimeEntry } from "@timeflow/shared";
import { getNumberLocale } from "../../../lib/locale";
import { Glyph } from "../../../components/tf/Glyph";
import { Badge } from "../../../components/tf/Badge";
import {
  formatDurationClock,
  formatMoneyExact,
} from "../../../lib/format-display";
import { amountCents } from "../../../lib/money";
import { entryEditPolicy } from "../../timer/lib/entry-edit-policy";
import { t } from "../../../lib/i18n";
import { exactAmountsLabel } from "../../../lib/invoice-totals";
import { logAmountsByCurrency } from "../lib/log-filters";
import {
  formatZonedTime,
  formatZonedWeekdayDate,
} from "../../../lib/zoned-calendar";

export function DayGroup({
  timeZone,
  entries,
  projectById,
  selectMode,
  selectedIds,
  onToggleSelect,
  onEdit,
  onDuplicate,
  onDelete,
}: {
  dayKey: string;
  timeZone: string;
  entries: TimeEntry[];
  projectById: Map<string, ProjectWithClient>;
  selectMode: boolean;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onEdit: (entry: TimeEntry) => void;
  onDuplicate: (entry: TimeEntry) => void;
  onDelete: (entry: TimeEntry) => void;
}) {
  const labelMs = entries[0]?.startedAt ?? Date.now();
  const dayLabel = formatZonedWeekdayDate(labelMs, timeZone, getNumberLocale());
  const daySeconds = entries.reduce(
    (s, e) => s + Math.floor((e.endedAt! - e.startedAt) / 1000),
    0,
  );
  const dayAmounts = logAmountsByCurrency(entries, projectById);

  return (
    <section>
      <div className="tf-log-group-heading flex items-baseline justify-between gap-2 px-1 pb-2.5">
        <h2 className="min-w-0 truncate text-sm font-bold capitalize text-[var(--ink)]">
          {dayLabel}
        </h2>
        <span className="fig min-w-0 text-right text-[13px] font-bold text-[var(--ink-2)]">
          {formatDurationClock(daySeconds)} ·{" "}
          {exactAmountsLabel(dayAmounts, [
            ...new Set(
              entries.map(
                (entry) =>
                  (entry.projectId &&
                    projectById.get(entry.projectId)?.clientCurrency) ||
                  "USD",
              ),
            ),
          ])}
        </span>
      </div>
      <div className="card p-1.5">
        {entries.map((entry, i) => (
          <LogRow
            key={entry.id}
            entry={entry}
            project={
              entry.projectId ? projectById.get(entry.projectId) : undefined
            }
            showDivider={i > 0}
            timeZone={timeZone}
            selectMode={selectMode}
            selected={selectedIds.has(entry.id)}
            onToggleSelect={() => onToggleSelect(entry.id)}
            onEdit={() => onEdit(entry)}
            onDuplicate={() => onDuplicate(entry)}
            onDelete={() => onDelete(entry)}
          />
        ))}
      </div>
    </section>
  );
}

function LogRow({
  entry,
  project,
  showDivider,
  timeZone,
  selectMode,
  selected,
  onToggleSelect,
  onEdit,
  onDuplicate,
  onDelete,
}: {
  entry: TimeEntry;
  project?: ProjectWithClient;
  showDivider: boolean;
  timeZone: string;
  selectMode: boolean;
  selected: boolean;
  onToggleSelect: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const canDelete = !entryEditPolicy(entry).sentInvoiced;
  const seconds =
    entry.endedAt != null
      ? Math.floor((entry.endedAt - entry.startedAt) / 1000)
      : 0;
  const cents =
    entry.billable && entry.hourlyRateCents != null
      ? amountCents(seconds, entry.hourlyRateCents)
      : 0;
  const timeRange =
    entry.endedAt != null
      ? `${formatZonedTime(entry.startedAt, timeZone)} – ${formatZonedTime(entry.endedAt, timeZone)}`
      : "—";
  const billingBadge =
    entry.invoicedAt == null
      ? null
      : entry.invoiceStatus === "paid"
        ? { variant: "rec" as const, label: t.invoices.status.paid }
        : { variant: "amber" as const, label: t.timer.invoiced };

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
        {project ? (
          <Glyph
            label={project.name}
            color={project.color}
            size={34}
            radius={10}
          />
        ) : (
          <span
            className="glyph shrink-0 bg-[var(--inset)] text-[var(--ink-3)]"
            style={{ width: 34, height: 34, borderRadius: 10, fontSize: 13 }}
          >
            ?
          </span>
        )}
        <div className="tf-log-description min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">
            {entry.description || "—"}
          </p>
          <div className="flex min-w-0 items-center gap-2">
            <p className="min-w-0 truncate text-xs text-[var(--ink-2)]">
              {project
                ? `${project.name} · ${project.clientName}`
                : t.timer.noProject}
            </p>
            {billingBadge ? (
              <Badge variant={billingBadge.variant}>{billingBadge.label}</Badge>
            ) : null}
          </div>
        </div>
        <span className="tf-log-time fig hidden shrink-0 text-right text-[12.5px] text-[var(--ink-2)] sm:block sm:w-[108px] lg:w-[120px]">
          {timeRange}
        </span>
        <span className="tf-log-duration fig w-12 shrink-0 text-right text-sm font-bold sm:w-16">
          {formatDurationClock(seconds)}
        </span>
        <span className="tf-log-amount fig w-14 shrink-0 text-right text-[13px] text-[var(--ink-2)] sm:w-20">
          {formatMoneyExact(cents, project?.clientCurrency ?? "USD")}
          <span className="block text-[10px]">
            {project?.clientCurrency ?? "USD"}
          </span>
        </span>
        <div className="tf-log-actions flex shrink-0 items-center gap-0.5">
          {!selectMode ? (
            <button
              type="button"
              className="tf-x hover"
              style={{ width: 32, height: 32, borderRadius: 9 }}
              aria-label={t.log.duplicate}
              onClick={onDuplicate}
            >
              <Copy
                className="h-[15px] w-[15px] text-[var(--ink-2)]"
                strokeWidth={1.9}
                aria-hidden
              />
            </button>
          ) : null}
          {!selectMode ? (
            <button
              type="button"
              className="tf-x hover"
              style={{ width: 32, height: 32, borderRadius: 9 }}
              aria-label={t.timer.editEntry}
              onClick={onEdit}
            >
              <Pencil
                className="h-[15px] w-[15px] text-[var(--ink-2)]"
                strokeWidth={1.9}
                aria-hidden
              />
            </button>
          ) : null}
          {!selectMode && canDelete ? (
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
          ) : null}
        </div>
      </div>
    </>
  );
}
