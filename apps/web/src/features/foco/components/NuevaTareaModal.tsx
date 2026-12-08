import { useState } from "react";
import { Play } from "lucide-react";
import type { ProjectWithClient } from "@timeflow/shared";
import { TfModal } from "../../../components/tf/TfModal";
import { TfToggle } from "../../../components/tf/TfToggle";
import { ProjectPicker } from "../../timer/components/ProjectPicker";
import { t } from "../../../lib/i18n";

type NuevaTareaModalProps = {
  open: boolean;
  projects: ProjectWithClient[];
  onClose: () => void;
  onSubmit: (values: {
    description: string;
    projectId: string | null;
    startNow: boolean;
  }) => Promise<void>;
  loading?: boolean;
};

export function NuevaTareaModal({
  open,
  projects,
  onClose,
  onSubmit,
  loading,
}: NuevaTareaModalProps) {
  const [description, setDescription] = useState("");
  const [projectId, setProjectId] = useState<string | null>(null);
  const [startNow, setStartNow] = useState(true);

  async function handleSubmit() {
    await onSubmit({
      description: description.trim(),
      projectId,
      startNow,
    });
    setDescription("");
    setProjectId(null);
    setStartNow(true);
  }

  return (
    <TfModal
      open={open}
      title={t.foco.newTask}
      onClose={onClose}
      scrollBody={false}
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
            <Play className="h-4 w-4 fill-current" aria-hidden />
            {t.timer.startRecording}
          </button>
        </>
      }
    >
      <>
        <div className="field">
          <label>{t.timer.project}</label>
          <ProjectPicker
            variant="tf"
            projects={projects}
            value={projectId}
            onChange={setProjectId}
            disabled={loading}
          />
        </div>
        <div className="field">
          <label>{t.timer.workingOn}</label>
          <input
            className="input"
            placeholder={t.timer.taskDescriptionPlaceholder}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-3 pt-0.5">
          <div className="flex-1">
            <p className="text-[13.5px] font-semibold text-[var(--ink)]">
              {t.timer.startRecordingNow}
            </p>
            <p className="text-xs text-[var(--ink-2)]">
              {t.timer.startRecordingHint}
            </p>
          </div>
          <TfToggle
            checked={startNow}
            onChange={setStartNow}
            accent="rec"
            aria-label={t.timer.startRecordingNow}
          />
        </div>
      </>
    </TfModal>
  );
}
