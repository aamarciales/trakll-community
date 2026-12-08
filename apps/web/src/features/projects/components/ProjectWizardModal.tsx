import { useEffect, useMemo, useState } from "react";
import { Calendar, Check, ChevronLeft, DollarSign, Plus } from "lucide-react";
import type {
  Client,
  ProjectCreate,
  ProjectWithClient,
} from "@timeflow/shared";
import { ColorPickerField } from "../../../components/tf/ColorPickerField";
import { TfModal } from "../../../components/tf/TfModal";
import { WizardStepper } from "../../../components/tf/WizardStepper";
import { Glyph } from "../../../components/tf/Glyph";
import { dollarsToCents } from "../../../lib/rates";
import {
  currencyRateAffix,
  formatRatePerHour,
} from "../../../lib/format-display";
import { formatMoney } from "../../../lib/money";
import { cn } from "../../../lib/cn";
import { t } from "../../../lib/i18n";

type FormState = {
  name: string;
  description: string;
  clientId: string;
  color: string;
  hourlyRate: string;
  budgetHours: string;
  hasBudget: boolean;
  billable: boolean;
};

type ProjectWizardModalProps = {
  open: boolean;
  clients: Client[];
  projects: ProjectWithClient[];
  defaultColor: string;
  onClose: () => void;
  onSave: (body: ProjectCreate) => Promise<void>;
  loading?: boolean;
};

function emptyForm(clients: Client[], defaultColor: string): FormState {
  return {
    name: "",
    description: "",
    clientId: clients[0]?.id ?? "",
    color: defaultColor,
    hourlyRate: "75",
    budgetHours: "60",
    hasBudget: true,
    billable: true,
  };
}

const STEPS = [
  { id: 1, label: t.projectWizard.step1 },
  { id: 2, label: t.projectWizard.step2 },
  { id: 3, label: t.projectWizard.step3 },
];

export function ProjectWizardModal({
  open,
  clients,
  projects,
  defaultColor,
  onClose,
  onSave,
  loading,
}: ProjectWizardModalProps) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<FormState>(emptyForm(clients, defaultColor));
  const [nameError, setNameError] = useState<string | undefined>();

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setForm(emptyForm(clients, defaultColor));
    setNameError(undefined);
  }, [open, clients, defaultColor]);

  const projectsByClient = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of projects) {
      map.set(p.clientId, (map.get(p.clientId) ?? 0) + 1);
    }
    return map;
  }, [projects]);

  const selectedClient = clients.find((c) => c.id === form.clientId);
  const currency = selectedClient?.currency ?? "USD";
  const rateAffix = currencyRateAffix(currency);

  const estimatedCents = useMemo(() => {
    if (!form.hasBudget) return 0;
    const rate = dollarsToCents(form.hourlyRate || "0");
    const hours = parseFloat(form.budgetHours.replace(",", ".")) || 0;
    return Math.round(rate * hours);
  }, [form.hourlyRate, form.budgetHours, form.hasBudget]);

  function validateStep1(): boolean {
    if (!form.name.trim()) {
      setNameError(t.common.nameRequired);
      return false;
    }
    setNameError(undefined);
    return true;
  }

  function validateStep2(): boolean {
    if (!form.clientId) return false;
    return true;
  }

  async function handleCreate() {
    if (!form.name.trim() || !form.clientId) return;
    const budgetHours = form.hasBudget
      ? parseFloat(form.budgetHours.replace(",", ".")) || null
      : null;
    await onSave({
      name: form.name.trim(),
      clientId: form.clientId,
      color: form.color,
      hourlyRateCents: dollarsToCents(form.hourlyRate),
      billable: form.billable,
      budgetHours,
    });
  }

  return (
    <TfModal
      open={open}
      title={t.projectWizard.title}
      onClose={onClose}
      width={600}
      footer={
        <>
          <button
            type="button"
            className="btn btn-light hover"
            style={{ visibility: step === 1 ? "hidden" : "visible" }}
            onClick={() => setStep((s) => s - 1)}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
            {t.projectWizard.back}
          </button>
          <div className="grow" />
          <button
            type="button"
            className="btn btn-ghost hover"
            onClick={onClose}
          >
            {t.common.cancel}
          </button>
          {step < 3 ? (
            <button
              type="button"
              className="btn btn-dark hover lift"
              onClick={() => {
                if (step === 1 && !validateStep1()) return;
                if (step === 2 && !validateStep2()) return;
                setStep((s) => s + 1);
              }}
            >
              {t.projectWizard.next}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-dark hover lift"
              disabled={loading}
              onClick={() => void handleCreate()}
            >
              {t.projectWizard.create}
            </button>
          )}
        </>
      }
    >
      <WizardStepper steps={STEPS} current={step} />

      <div style={{ minHeight: 268 }}>
        {step === 1 ? (
          <div className="flex flex-col gap-4">
            <div className="field">
              <label>{t.projects.name}</label>
              <input
                className="input"
                placeholder="e.g. Brand identity redesign"
                value={form.name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, name: e.target.value }))
                }
              />
              {nameError ? (
                <span className="text-xs text-[var(--stop)]">{nameError}</span>
              ) : null}
            </div>
            <div className="field">
              <label>
                {t.projectWizard.description}{" "}
                <span className="font-medium text-[var(--ink-3)]">
                  · opcional
                </span>
              </label>
              <textarea
                className="input"
                rows={2}
                placeholder={t.projects.scopePlaceholder}
                value={form.description}
                onChange={(e) =>
                  setForm((f) => ({ ...f, description: e.target.value }))
                }
              />
            </div>
            <div className="field">
              <label>{t.projects.color}</label>
              <ColorPickerField
                value={form.color}
                onChange={(color) => setForm((f) => ({ ...f, color }))}
              />
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="flex flex-col gap-2">
            <div className="field">
              <label>{t.clients.name}</label>
            </div>
            <div className="-mt-2 flex flex-col gap-2">
              {clients.map((client) => {
                const count = projectsByClient.get(client.id) ?? 0;
                const clientProject = projects.find(
                  (p) => p.clientId === client.id,
                );
                const rate = clientProject
                  ? clientProject.hourlyRateCents / 100
                  : null;
                return (
                  <button
                    key={client.id}
                    type="button"
                    className={cn(
                      "pickrow hover",
                      form.clientId === client.id && "sel",
                    )}
                    onClick={() =>
                      setForm((f) => ({ ...f, clientId: client.id }))
                    }
                  >
                    <Glyph
                      label={client.name}
                      color="#6B6B70"
                      size={32}
                      radius={9}
                    />
                    <div className="min-w-0 flex-1 text-left">
                      <div className="text-sm font-semibold">{client.name}</div>
                      <div className="text-xs text-[var(--ink-2)]">
                        {count} {count === 1 ? "proyecto" : "proyectos"}
                        {rate != null && clientProject
                          ? ` · ${formatRatePerHour(clientProject.hourlyRateCents, client.currency)}`
                          : ""}
                      </div>
                    </div>
                    {form.clientId === client.id ? (
                      <Check
                        className="h-[17px] w-[17px] shrink-0"
                        strokeWidth={2.5}
                        aria-hidden
                      />
                    ) : null}
                  </button>
                );
              })}
              <button
                type="button"
                className="pickrow pickrow-dashed hover"
                disabled
              >
                <Plus className="h-4 w-4" aria-hidden />
                {t.projectWizard.newClient}
              </button>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="flex flex-col gap-4">
            <div className="field">
              <label>{t.projects.hourlyRate}</label>
              <div className="input-affix">
                <input
                  className="input fig"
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
            <div className="flex gap-3.5">
              <div className="field flex-1">
                <label>{t.projectWizard.startDate}</label>
                <div className="input flex items-center gap-2">
                  <Calendar
                    className="h-[15px] w-[15px] text-[var(--ink-3)]"
                    aria-hidden
                  />
                  <span className="fig">—</span>
                </div>
              </div>
              <div className="field flex-1">
                <label>{t.projectWizard.dueDate}</label>
                <div className="input flex items-center gap-2">
                  <Calendar
                    className="h-[15px] w-[15px] text-[var(--ink-3)]"
                    aria-hidden
                  />
                  <span className="fig">—</span>
                </div>
              </div>
            </div>
            {form.hasBudget ? (
              <div className="inset flex items-center gap-3 px-4 py-3.5">
                <DollarSign
                  className="h-[18px] w-[18px] text-[var(--ink-2)]"
                  aria-hidden
                />
                <div className="flex-1 text-[13px] text-[var(--ink-2)]">
                  {t.projectWizard.estimatedBudget}
                </div>
                <div className="fig whitespace-nowrap text-lg font-extrabold">
                  {formatMoney(estimatedCents, currency)}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </TfModal>
  );
}
