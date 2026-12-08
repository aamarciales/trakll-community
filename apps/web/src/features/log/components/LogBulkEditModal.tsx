import { useEffect, useState } from "react";
import type { ProjectWithClient } from "@timeflow/shared";
import { TfModal } from "../../../components/tf/TfModal";
import { ProjectPicker } from "../../timer/components/ProjectPicker";
import { t } from "../../../lib/i18n";

export type BulkEditPatch = {
  description?: string;
  projectId?: string | null;
};

type LogBulkEditModalProps = {
  open: boolean;
  count: number;
  projects: ProjectWithClient[];
  loading?: boolean;
  onClose: () => void;
  onApply: (patch: BulkEditPatch) => Promise<void>;
};

export function LogBulkEditModal({
  open,
  count,
  projects,
  loading,
  onClose,
  onApply,
}: LogBulkEditModalProps) {
  const [description, setDescription] = useState("");
  const [projectId, setProjectId] = useState<string | null | undefined>(
    undefined,
  );
  const [changeDescription, setChangeDescription] = useState(false);
  const [changeProject, setChangeProject] = useState(false);

  useEffect(() => {
    if (open) {
      setDescription("");
      setProjectId(undefined);
      setChangeDescription(false);
      setChangeProject(false);
    }
  }, [open]);

  async function handleApply() {
    const patch: BulkEditPatch = {};
    if (changeDescription) patch.description = description;
    if (changeProject) patch.projectId = projectId ?? null;
    if (Object.keys(patch).length === 0) return;
    await onApply(patch);
    onClose();
  }

  return (
    <TfModal
      open={open}
      title={t.log.bulkEditTitle}
      onClose={onClose}
      width={480}
      footer={
        <>
          <div className="grow" />
          <button
            type="button"
            className="btn btn-light hover"
            onClick={onClose}
            disabled={loading}
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            className="btn btn-dark hover lift"
            disabled={loading || (!changeDescription && !changeProject)}
            onClick={() => void handleApply()}
          >
            {t.log.bulkEditApply.replace("{count}", String(count))}
          </button>
        </>
      }
    >
      <p className="mb-4 text-sm text-[var(--ink-2)]">
        {t.log.bulkEditHint.replace("{count}", String(count))}
      </p>
      <div className="flex flex-col gap-4">
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            className="mt-1 h-4 w-4 accent-[var(--ink)]"
            checked={changeDescription}
            onChange={(e) => setChangeDescription(e.target.checked)}
          />
          <span className="flex min-w-0 flex-1 flex-col gap-2">
            <span className="text-sm font-semibold">{t.timer.description}</span>
            <input
              className="input"
              value={description}
              disabled={!changeDescription}
              onChange={(e) => setDescription(e.target.value)}
            />
          </span>
        </label>
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            className="mt-1 h-4 w-4 accent-[var(--ink)]"
            checked={changeProject}
            onChange={(e) => setChangeProject(e.target.checked)}
          />
          <span className="flex min-w-0 flex-1 flex-col gap-2">
            <span className="text-sm font-semibold">{t.projects.name}</span>
            <ProjectPicker
              projects={projects}
              value={projectId ?? null}
              onChange={setProjectId}
              disabled={!changeProject}
              variant="tf"
            />
          </span>
        </label>
      </div>
    </TfModal>
  );
}
