import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Trash2 } from "lucide-react";
import type { Activity, ActivityEntryWithActivity } from "@timeflow/shared";
import { TfModal } from "../../../components/tf/TfModal";
import { TfSelect } from "../../../components/tf/TfSelect";
import { t } from "../../../lib/i18n";

type ActivityEntrySheetProps = {
  open: boolean;
  entry: ActivityEntryWithActivity | null;
  activities: Activity[];
  onClose: () => void;
  onSave: (values: {
    activityId: string;
    description: string;
    startedAt: number;
    endedAt: number;
  }) => void | Promise<void>;
  onDelete?: () => void | Promise<void>;
  deleteLoading?: boolean;
  loading?: boolean;
};

function toLocalInput(ms: number): string {
  return format(ms, "yyyy-MM-dd'T'HH:mm");
}

function fromLocalInput(value: string): number {
  return new Date(value).getTime();
}

export function ActivityEntrySheet({
  open,
  entry,
  activities,
  onClose,
  onSave,
  onDelete,
  deleteLoading,
  loading,
}: ActivityEntrySheetProps) {
  const [activityId, setActivityId] = useState(
    entry?.activityId ?? activities[0]?.id ?? "",
  );
  const [description, setDescription] = useState(entry?.description ?? "");
  const [startedAt, setStartedAt] = useState(
    toLocalInput(entry?.startedAt ?? Date.now() - 3600000),
  );
  const [endedAt, setEndedAt] = useState(
    toLocalInput(entry?.endedAt ?? Date.now()),
  );
  const [error, setError] = useState<string | undefined>();

  useEffect(() => {
    if (!open) return;
    setActivityId(entry?.activityId ?? activities[0]?.id ?? "");
    setDescription(entry?.description ?? "");
    const now = Date.now();
    setStartedAt(toLocalInput(entry?.startedAt ?? now - 3600000));
    setEndedAt(toLocalInput(entry?.endedAt ?? now));
    setError(undefined);
  }, [open, entry, activities]);

  async function handleSave() {
    const start = fromLocalInput(startedAt);
    const end = fromLocalInput(endedAt);
    if (!activityId) {
      setError(t.common.chooseActivity);
      return;
    }
    if (end <= start) {
      setError(t.timer.timeError);
      return;
    }
    await onSave({ activityId, description, startedAt: start, endedAt: end });
  }

  return (
    <TfModal
      open={open}
      title={entry ? t.goals.editEntry : t.goals.addEntry}
      onClose={onClose}
      footer={
        <>
          {entry && onDelete ? (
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
            onClick={() => void handleSave()}
          >
            {t.common.save}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="field">
          <label>{t.goals.activities}</label>
          <TfSelect
            value={activityId}
            onChange={(e) => setActivityId(e.target.value)}
            displayValue={
              activities.find((a) => a.id === activityId)?.name ?? "—"
            }
          >
            {activities.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </TfSelect>
        </div>
        <div className="field">
          <label>{t.timer.description}</label>
          <input
            className="input"
            value={description}
            placeholder={t.goals.activityNamePlaceholder}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-4 sm:flex-row">
          <div className="field flex-1">
            <label>{t.timer.startedAt}</label>
            <input
              className="input"
              type="datetime-local"
              value={startedAt}
              onChange={(e) => setStartedAt(e.target.value)}
            />
          </div>
          <div className="field flex-1">
            <label>{t.timer.endedAt}</label>
            <input
              className="input"
              type="datetime-local"
              value={endedAt}
              onChange={(e) => setEndedAt(e.target.value)}
            />
          </div>
        </div>
        {error ? (
          <span className="text-xs text-[var(--stop)]">{error}</span>
        ) : null}
      </div>
    </TfModal>
  );
}
