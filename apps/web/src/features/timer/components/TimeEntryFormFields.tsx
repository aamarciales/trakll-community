import type { Dispatch, SetStateAction } from "react";
import type { ProjectWithClient } from "@timeflow/shared";
import { ProjectPicker } from "./ProjectPicker";
import { toLocalInput } from "../lib/time-entry-form";
export { toLocalInput, fromLocalInput } from "../lib/time-entry-form";
import { t } from "../../../lib/i18n";

export type TimeEntryFormState = {
  description: string;
  projectId: string | null;
  startedAt: string;
  endedAt: string;
  billable: boolean;
};

export function defaultTimeEntryForm(): TimeEntryFormState {
  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 3600_000);
  return {
    description: "",
    projectId: null,
    startedAt: toLocalInput(oneHourAgo.getTime()),
    endedAt: toLocalInput(now.getTime()),
    billable: true,
  };
}

type TimeEntryFormFieldsProps = {
  form: TimeEntryFormState;
  setForm: Dispatch<SetStateAction<TimeEntryFormState>>;
  projects: ProjectWithClient[];
  disabled?: boolean;
  timeError?: string;
};

export function TimeEntryFormFields({
  form,
  setForm,
  projects,
  disabled,
  timeError,
}: TimeEntryFormFieldsProps) {
  return (
    <div className="flex flex-col gap-4">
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
        <label>{t.timer.startedAt}</label>
        <input
          step="1"
          type="datetime-local"
          className="input"
          value={form.startedAt}
          disabled={disabled}
          onChange={(e) =>
            setForm((f) => ({ ...f, startedAt: e.target.value }))
          }
        />
        {timeError ? (
          <span className="text-xs text-[var(--stop)]">{timeError}</span>
        ) : null}
      </div>
      <div className="field">
        <label>{t.timer.endedAt}</label>
        <input
          step="1"
          type="datetime-local"
          className="input"
          value={form.endedAt}
          disabled={disabled}
          onChange={(e) => setForm((f) => ({ ...f, endedAt: e.target.value }))}
        />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={form.billable}
          disabled={disabled}
          onChange={(e) =>
            setForm((f) => ({ ...f, billable: e.target.checked }))
          }
        />
        {t.timer.billable}
      </label>
    </div>
  );
}
