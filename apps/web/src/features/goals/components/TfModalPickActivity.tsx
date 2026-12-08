import { Plus } from "lucide-react";
import type { Activity } from "@timeflow/shared";
import { Glyph } from "../../../components/tf/Glyph";
import { t } from "../../../lib/i18n";

export function TfModalPickActivity({
  open,
  activities,
  onClose,
  onPick,
  onCreate,
}: {
  open: boolean;
  activities: Activity[];
  onClose: () => void;
  onPick: (id: string) => void;
  onCreate: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="tf-overlay tf-overlay-portal"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="tf-modal"
        style={{ width: 420, maxWidth: "calc(100% - 24px)" }}
      >
        <div className="tf-modal-head">
          <h2 id="tf-modal-title">{t.goals.pickActivity}</h2>
        </div>
        <div className="tf-modal-body flex flex-col gap-2 p-4">
          {activities.length === 0 ? (
            <p className="text-sm text-[var(--ink-3)]">
              {t.goals.emptyActivities}
            </p>
          ) : (
            activities.map((a) => (
              <button
                key={a.id}
                type="button"
                className="pickrow hover"
                onClick={() => onPick(a.id)}
              >
                <Glyph label={a.name} color={a.color} size={34} radius={10} />
                <span className="font-semibold">{a.name}</span>
              </button>
            ))
          )}
          <button
            type="button"
            className="pickrow pickrow-dashed hover mt-1"
            onClick={onCreate}
          >
            <Plus className="h-4 w-4" aria-hidden />
            {t.goals.createActivity}
          </button>
        </div>
        <div className="tf-modal-foot">
          <div className="grow" />
          <button
            type="button"
            className="btn btn-light hover"
            onClick={onClose}
          >
            {t.common.cancel}
          </button>
        </div>
      </div>
    </div>
  );
}
