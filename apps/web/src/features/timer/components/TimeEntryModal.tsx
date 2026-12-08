import { useEffect, useMemo, useState } from "react";
import { Clock, Trash2 } from "lucide-react";
import type { ProjectWithClient, TimeEntry } from "@timeflow/shared";
import { TfModal } from "../../../components/tf/TfModal";
import { TfToggle } from "../../../components/tf/TfToggle";
import { ProjectPicker } from "./ProjectPicker";
import { formatDurationClock } from "../../../lib/format-display";
import { formatRatePerHour } from "../../../lib/format-display";
import { amountCents, formatMoney } from "../../../lib/money";
import { t } from "../../../lib/i18n";
import { useTimeEntryEditGate } from "../hooks/useTimeEntryEditGate";
import {
  toDateInput,
  toTimeInput,
  fromLocalInput,
} from "../lib/time-entry-form";
import type { TimeEntryDraft } from "../lib/time-entry-draft";

type TimeEntryModalProps = {
  open: boolean;
  entry: TimeEntry | null;
  initialDraft?: TimeEntryDraft | null;
  projects: ProjectWithClient[];
  onClose: () => void;
  onSave: (
    values: {
      description: string;
      projectId: string | null;
      startedAt: number;
      endedAt: number;
      billable: boolean;
    },
    options?: { confirmSentInvoiceEdit?: boolean },
  ) => Promise<void>;
  onDelete?: () => Promise<void>;
  deleteLoading?: boolean;
  loading?: boolean;
};

type FormState = {
  description: string;
  projectId: string | null;
  date: string;
  endDate: string;
  startTime: string;
  endTime: string;
  billable: boolean;
};

function defaultForm(): FormState {
  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 3600_000);
  return {
    description: "",
    projectId: null,
    date: toDateInput(oneHourAgo.getTime()),
    endDate: toDateInput(now.getTime()),
    startTime: toTimeInput(oneHourAgo.getTime()),
    endTime: toTimeInput(now.getTime()),
    billable: true,
  };
}

function formFromEntry(entry: TimeEntry): FormState {
  const end = entry.endedAt ?? Date.now();
  return {
    description: entry.description,
    projectId: entry.projectId,
    date: toDateInput(entry.startedAt),
    endDate: toDateInput(end),
    startTime: toTimeInput(entry.startedAt),
    endTime: toTimeInput(end),
    billable: entry.billable,
  };
}

function formFromDraft(draft: TimeEntryDraft): FormState {
  return {
    description: draft.description,
    projectId: draft.projectId,
    date: toDateInput(draft.startedAt),
    endDate: toDateInput(draft.endedAt),
    startTime: toTimeInput(draft.startedAt),
    endTime: toTimeInput(draft.endedAt),
    billable: draft.billable,
  };
}

export function TimeEntryModal({
  open,
  entry,
  initialDraft,
  projects,
  onClose,
  onSave,
  onDelete,
  deleteLoading,
  loading,
}: TimeEntryModalProps) {
  const [form, setForm] = useState<FormState>(defaultForm);
  const [timeError, setTimeError] = useState<string | undefined>();

  useEffect(() => {
    if (open) {
      setForm(
        entry
          ? formFromEntry(entry)
          : initialDraft
            ? formFromDraft(initialDraft)
            : defaultForm(),
      );
      setTimeError(undefined);
      resetUnlock();
    }
  }, [open, entry?.id, initialDraft]);

  const { policy, disabled, unlocked, requestUnlock, resetUnlock } =
    useTimeEntryEditGate(entry);
  const deleteDisabled = policy.sentInvoiced;

  const startedAt = fromLocalInput(
    `${form.date}T${form.startTime}`,
    entry?.startedAt ?? initialDraft?.startedAt,
  );
  const endedAt = fromLocalInput(
    `${form.endDate}T${form.endTime}`,
    entry?.endedAt ?? initialDraft?.endedAt,
  );
  const durationSec = Math.max(0, Math.floor((endedAt - startedAt) / 1000));

  const project = projects.find((p) => p.id === form.projectId);
  const rateCents = !form.billable
    ? null
    : entry && form.projectId === entry.projectId
      ? (entry.hourlyRateCents ??
        (!entry.billable ? (project?.hourlyRateCents ?? null) : null))
      : (project?.hourlyRateCents ?? null);
  const currency = project?.clientCurrency ?? "USD";
  const amount =
    rateCents != null && durationSec > 0
      ? amountCents(durationSec, rateCents)
      : null;

  const durationLabel = useMemo(
    () => formatDurationClock(durationSec),
    [durationSec],
  );

  async function handleSubmit() {
    if (disabled) {
      if (!requestUnlock()) return;
    }
    if (
      !Number.isFinite(startedAt) ||
      !Number.isFinite(endedAt) ||
      endedAt <= startedAt
    ) {
      setTimeError(t.timer.timeError);
      return;
    }
    setTimeError(undefined);
    await onSave(
      {
        description: form.description.trim(),
        projectId: form.projectId,
        startedAt,
        endedAt,
        billable: form.billable,
      },
      policy.sentInvoiced && unlocked
        ? { confirmSentInvoiceEdit: true }
        : undefined,
    );
  }

  return (
    <TfModal
      open={open}
      title={
        entry
          ? t.timer.editEntry
          : initialDraft
            ? t.log.duplicateEntry
            : t.timer.createEntry
      }
      onClose={onClose}
      width={560}
      footer={
        <>
          {entry && onDelete && !deleteDisabled ? (
            <button
              type="button"
              className="btn btn-ghost hover"
              style={{ color: "var(--stop)" }}
              disabled={deleteLoading}
              onClick={() => void onDelete()}
            >
              <Trash2 className="h-4 w-4" aria-hidden />
              {t.common.delete}
            </button>
          ) : null}
          <div className="grow" />
          <button
            type="button"
            className="btn btn-light hover"
            onClick={onClose}
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            className="btn btn-dark hover lift"
            disabled={loading}
            onClick={() => {
              if (disabled && !unlocked) {
                requestUnlock();
                return;
              }
              void handleSubmit();
            }}
          >
            {disabled && !unlocked
              ? t.timer.allowEdit
              : entry
                ? t.timer.saveChanges
                : t.common.create}
          </button>
        </>
      }
    >
      {policy.bannerMessage ? (
        <div className="mb-4 rounded-[12px] border border-[var(--amber-soft)] bg-[var(--amber-soft)]/40 px-3.5 py-3">
          <p className="text-sm text-[var(--amber)]">{policy.bannerMessage}</p>
        </div>
      ) : null}
      <div className="flex flex-col gap-4">
        <div className="field">
          <label>{t.projects.name}</label>
          <ProjectPicker
            projects={projects}
            value={form.projectId}
            onChange={(projectId) => setForm((f) => ({ ...f, projectId }))}
            disabled={disabled}
          />
        </div>
        <div className="field">
          <label>{t.timer.description}</label>
          <input
            className="input"
            value={form.description}
            disabled={disabled}
            onChange={(e) =>
              setForm((f) => ({ ...f, description: e.target.value }))
            }
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="field">
            <label>{t.timer.startDate}</label>
            <input
              type="date"
              className="input"
              value={form.date}
              disabled={disabled}
              onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
            />
          </div>
          <div className="field flex-1">
            <label>{t.timer.startedAt}</label>
            <input
              step="1"
              type="time"
              className="input fig"
              value={form.startTime}
              disabled={disabled}
              onChange={(e) =>
                setForm((f) => ({ ...f, startTime: e.target.value }))
              }
            />
          </div>
          <div className="field">
            <label>{t.timer.endDate}</label>
            <input
              type="date"
              className="input"
              value={form.endDate}
              disabled={disabled}
              onChange={(e) =>
                setForm((f) => ({ ...f, endDate: e.target.value }))
              }
            />
          </div>
          <div className="field flex-1">
            <label>{t.timer.endedAt}</label>
            <input
              step="1"
              type="time"
              className="input fig"
              value={form.endTime}
              disabled={disabled}
              onChange={(e) =>
                setForm((f) => ({ ...f, endTime: e.target.value }))
              }
            />
          </div>
        </div>
        {timeError ? (
          <span className="text-xs text-[var(--stop)]">{timeError}</span>
        ) : null}
        <div className="inset flex items-center gap-3 px-4 py-3.5">
          <Clock
            className="h-[18px] w-[18px] text-[var(--ink-2)]"
            strokeWidth={1.9}
            aria-hidden
          />
          <div className="flex-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-3)]">
              {t.timer.duration}
            </div>
            <p className="fig mt-0.5 text-xl font-extrabold">{durationLabel}</p>
          </div>
          {rateCents != null && amount != null ? (
            <div className="text-right">
              <div className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-3)]">
                {t.timer.amountAtRate} ·{" "}
                {formatRatePerHour(rateCents, currency)}
              </div>
              <p
                className="fig mt-0.5 text-xl font-extrabold"
                style={{ color: "var(--rec)" }}
              >
                {formatMoney(amount, currency)}
              </p>
            </div>
          ) : null}
        </div>
        <div className="flex items-center gap-3">
          <span className="flex-1 text-[13.5px] font-semibold">
            {t.timer.billableToggle}
          </span>
          <TfToggle
            checked={form.billable}
            onChange={(v) => setForm((f) => ({ ...f, billable: v }))}
            accent="rec"
            disabled={disabled}
            aria-label={t.timer.billableToggle}
          />
        </div>
      </div>
    </TfModal>
  );
}
