import { useEffect, useState } from "react";
import type { ProjectWithClient, TimeEntry } from "@timeflow/shared";
import { EntitySheet } from "../../../components/EntitySheet";
import { useMediaQuery } from "../../../lib/use-media-query";
import { t } from "../../../lib/i18n";
import { TimeEntryModal } from "./TimeEntryModal";
import { useTimeEntryEditGate } from "../hooks/useTimeEntryEditGate";
import {
  TimeEntryFormFields,
  defaultTimeEntryForm,
  fromLocalInput,
  toLocalInput,
  type TimeEntryFormState,
} from "./TimeEntryFormFields";
import type { TimeEntryDraft } from "../lib/time-entry-draft";

type TimeEntrySheetProps = {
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

function formFromEntry(entry: TimeEntry): TimeEntryFormState {
  return {
    description: entry.description,
    projectId: entry.projectId,
    startedAt: toLocalInput(entry.startedAt),
    endedAt:
      entry.endedAt != null
        ? toLocalInput(entry.endedAt)
        : toLocalInput(Date.now()),
    billable: entry.billable,
  };
}

function formFromDraft(draft: TimeEntryDraft): TimeEntryFormState {
  return {
    description: draft.description,
    projectId: draft.projectId,
    startedAt: toLocalInput(draft.startedAt),
    endedAt: toLocalInput(draft.endedAt),
    billable: draft.billable,
  };
}

export function TimeEntrySheet(props: TimeEntrySheetProps) {
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  if (isDesktop) {
    return <TimeEntryModal {...props} />;
  }
  return <TimeEntryMobileSheet {...props} />;
}

function TimeEntryMobileSheet({
  open,
  entry,
  initialDraft,
  projects,
  onClose,
  onSave,
  onDelete,
  deleteLoading,
  loading,
}: TimeEntrySheetProps) {
  const [form, setForm] = useState<TimeEntryFormState>(defaultTimeEntryForm);
  const [timeError, setTimeError] = useState<string | undefined>();

  async function handleSubmit() {
    if (disabled && !unlocked) {
      if (!requestUnlock()) return;
    }
    const startedAt = fromLocalInput(
      form.startedAt,
      entry?.startedAt ?? initialDraft?.startedAt,
    );
    const endedAt = fromLocalInput(
      form.endedAt,
      entry?.endedAt ?? initialDraft?.endedAt,
    );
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

  const { policy, disabled, unlocked, requestUnlock, resetUnlock } =
    useTimeEntryEditGate(entry);
  const deleteDisabled = policy.sentInvoiced;

  useEffect(() => {
    if (open) {
      setForm(
        entry
          ? formFromEntry(entry)
          : initialDraft
            ? formFromDraft(initialDraft)
            : defaultTimeEntryForm(),
      );
      setTimeError(undefined);
      resetUnlock();
    }
  }, [open, entry?.id, initialDraft]);

  return (
    <EntitySheet
      open={open}
      title={
        entry
          ? t.timer.editEntry
          : initialDraft
            ? t.log.duplicateEntry
            : t.timer.createEntry
      }
      onClose={onClose}
      onSubmit={() => void handleSubmit()}
      onDelete={
        entry && onDelete && !deleteDisabled ? () => void onDelete() : undefined
      }
      deleteLoading={deleteLoading}
      loading={loading}
      submitLabel={entry ? t.common.save : t.common.create}
    >
      {policy.bannerMessage ? (
        <p className="mb-4 text-sm text-[var(--amber)]">
          {policy.bannerMessage}
        </p>
      ) : null}
      <TimeEntryFormFields
        form={form}
        setForm={setForm}
        projects={projects}
        disabled={disabled}
        timeError={timeError}
      />
    </EntitySheet>
  );
}
