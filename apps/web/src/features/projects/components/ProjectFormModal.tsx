import { useEffect, useMemo, useState } from "react";
import type {
  Client,
  ProjectCreate,
  ProjectWithClient,
} from "@timeflow/shared";
import { ColorPickerField } from "../../../components/tf/ColorPickerField";
import { TfModal } from "../../../components/tf/TfModal";
import { TfSelect } from "../../../components/tf/TfSelect";
import { currencyRateAffix } from "../../../lib/format-display";
import { centsToDollarsString, dollarsToCents } from "../../../lib/rates";
import { t } from "../../../lib/i18n";

type FormState = {
  name: string;
  clientId: string;
  color: string;
  hourlyRate: string;
  billable: boolean;
  hasBudget: boolean;
  budgetHours: string;
};

type ProjectFormModalProps = {
  open: boolean;
  project: ProjectWithClient | null;
  clients: Client[];
  defaultColor: string;
  onClose: () => void;
  onSave: (body: ProjectCreate, id?: string) => Promise<void>;
  loading?: boolean;
};

function emptyForm(clients: Client[], defaultColor: string): FormState {
  return {
    name: "",
    clientId: clients[0]?.id ?? "",
    color: defaultColor,
    hourlyRate: "75.00",
    billable: true,
    hasBudget: false,
    budgetHours: "60",
  };
}

export function ProjectFormModal({
  open,
  project,
  clients,
  defaultColor,
  onClose,
  onSave,
  loading,
}: ProjectFormModalProps) {
  const [form, setForm] = useState<FormState>(emptyForm(clients, defaultColor));
  const [nameError, setNameError] = useState<string | undefined>();

  const clientLabel = useMemo(() => {
    if (!form.clientId) return t.projects.selectClient;
    return (
      clients.find((c) => c.id === form.clientId)?.name ??
      t.projects.selectClient
    );
  }, [clients, form.clientId]);

  const currency =
    clients.find((c) => c.id === form.clientId)?.currency ?? "USD";
  const rateAffix = currencyRateAffix(currency);

  useEffect(() => {
    if (!open) return;
    if (project) {
      setForm({
        name: project.name,
        clientId: project.clientId,
        color: project.color,
        hourlyRate: centsToDollarsString(project.hourlyRateCents),
        billable: project.billable,
        hasBudget: project.budgetHours != null,
        budgetHours:
          project.budgetHours != null ? String(project.budgetHours) : "60",
      });
    } else {
      setForm(emptyForm(clients, defaultColor));
    }
    setNameError(undefined);
  }, [open, project?.id, clients, defaultColor]);

  async function handleSubmit() {
    if (!form.name.trim()) {
      setNameError(t.common.nameRequired);
      return;
    }
    if (!form.clientId) return;
    const budgetHours = form.hasBudget
      ? parseFloat(form.budgetHours.replace(",", ".")) || null
      : null;
    await onSave(
      {
        name: form.name.trim(),
        clientId: form.clientId,
        color: form.color,
        hourlyRateCents: dollarsToCents(form.hourlyRate),
        billable: form.billable,
        budgetHours,
      },
      project?.id,
    );
  }

  return (
    <TfModal
      open={open}
      title={project ? t.projects.edit : t.projects.create}
      onClose={onClose}
      width={560}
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
            {project ? t.common.save : t.common.create}
          </button>
        </>
      }
    >
      <>
        <div className="field">
          <label>{t.projects.name}</label>
          <input
            className="input"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          />
          {nameError ? (
            <span className="text-xs text-[var(--stop)]">{nameError}</span>
          ) : null}
        </div>
        <div className="field">
          <label>{t.projects.client}</label>
          <TfSelect
            value={form.clientId}
            displayValue={clientLabel}
            onChange={(e) =>
              setForm((f) => ({ ...f, clientId: e.target.value }))
            }
          >
            <option value="">{t.projects.selectClient}</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </TfSelect>
        </div>
        <div className="field">
          <label>{t.projects.color}</label>
          <ColorPickerField
            value={form.color}
            onChange={(color) => setForm((f) => ({ ...f, color }))}
          />
        </div>
        <div className="field">
          <label>{t.projects.hourlyRate}</label>
          <div className="input-affix">
            <input
              className="input"
              inputMode="decimal"
              value={form.hourlyRate}
              onChange={(e) =>
                setForm((f) => ({ ...f, hourlyRate: e.target.value }))
              }
            />
            <span className="affix">{rateAffix}</span>
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.billable}
            onChange={(e) =>
              setForm((f) => ({ ...f, billable: e.target.checked }))
            }
          />
          {t.projects.billable}
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.hasBudget}
            onChange={(e) =>
              setForm((f) => ({ ...f, hasBudget: e.target.checked }))
            }
          />
          {t.projects.hasBudget}
        </label>
        {form.hasBudget ? (
          <div className="field">
            <label>{t.projectWizard.budgetHours}</label>
            <div className="input-affix">
              <input
                className="input fig"
                inputMode="decimal"
                value={form.budgetHours}
                onChange={(e) =>
                  setForm((f) => ({ ...f, budgetHours: e.target.value }))
                }
              />
              <span className="affix">h</span>
            </div>
          </div>
        ) : null}
      </>
    </TfModal>
  );
}
