import { useEffect, useState } from "react";
import type { Activity, ActivityCreate } from "@timeflow/shared";
import { TfModal } from "../../../components/tf/TfModal";
import { ColorPickerField } from "../../../components/tf/ColorPickerField";
import { t } from "../../../lib/i18n";

const DEFAULT_COLORS = [
  "#8B6DD0",
  "#3D9A70",
  "#C96442",
  "#4A90D9",
  "#E0584C",
  "#B07F2A",
];

type ActivityModalProps = {
  open: boolean;
  activity?: Activity | null;
  onClose: () => void;
  onSubmit: (values: ActivityCreate) => void | Promise<void>;
  loading?: boolean;
};

export function ActivityModal({
  open,
  activity,
  onClose,
  onSubmit,
  loading,
}: ActivityModalProps) {
  const [name, setName] = useState(activity?.name ?? "");
  const [color, setColor] = useState(activity?.color ?? DEFAULT_COLORS[0]!);
  const [weeklyHours, setWeeklyHours] = useState(
    activity?.weeklyGoalSeconds != null
      ? String(activity.weeklyGoalSeconds / 3600)
      : "",
  );
  const [nameError, setNameError] = useState<string | undefined>();

  useEffect(() => {
    if (!open) return;
    setName(activity?.name ?? "");
    setColor(activity?.color ?? DEFAULT_COLORS[0]!);
    setWeeklyHours(
      activity?.weeklyGoalSeconds != null
        ? String(activity.weeklyGoalSeconds / 3600)
        : "",
    );
    setNameError(undefined);
  }, [open, activity]);

  async function handleSubmit() {
    if (!name.trim()) {
      setNameError(t.common.nameRequired);
      return;
    }
    const hours = weeklyHours.trim()
      ? Number(weeklyHours.replace(",", "."))
      : null;
    if (hours != null && (Number.isNaN(hours) || hours <= 0)) {
      setNameError(t.common.invalidWeeklyGoal);
      return;
    }
    await onSubmit({
      name: name.trim(),
      color,
      weeklyGoalSeconds: hours != null ? Math.round(hours * 3600) : null,
    });
  }

  return (
    <TfModal
      open={open}
      title={activity ? t.goals.editActivity : t.goals.createActivity}
      onClose={onClose}
      footer={
        <>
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
            onClick={() => void handleSubmit()}
          >
            {activity ? t.common.save : t.common.create}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="field">
          <label>{t.goals.activityName}</label>
          <input
            className="input"
            value={name}
            placeholder={t.goals.activityNamePlaceholder}
            onChange={(e) => setName(e.target.value)}
          />
          {nameError ? (
            <span className="text-xs text-[var(--stop)]">{nameError}</span>
          ) : null}
        </div>
        <div className="field">
          <label>{t.projects.color}</label>
          <ColorPickerField value={color} onChange={setColor} />
        </div>
        <div className="field">
          <label>{t.goals.weeklyGoal}</label>
          <input
            className="input"
            type="text"
            inputMode="decimal"
            value={weeklyHours}
            placeholder={t.common.optional}
            onChange={(e) => setWeeklyHours(e.target.value)}
          />
          <span className="text-xs text-[var(--ink-3)]">
            {t.goals.weeklyGoalHint}
          </span>
        </div>
      </div>
    </TfModal>
  );
}
