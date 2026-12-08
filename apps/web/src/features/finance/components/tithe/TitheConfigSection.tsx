import { useState } from "react";
import { Pencil, Save, X } from "lucide-react";
import { toast } from "sonner";
import type { TitheConfig } from "@finance/types/domain";
import { useT } from "../../../../lib/i18n";

// Editing state lives here — the config table is its only consumer.
export function TitheConfigSection({
  incomeCategories,
  titheConfig,
  onSave,
}: {
  incomeCategories: any[];
  titheConfig: TitheConfig | undefined;
  onSave: (config: TitheConfig) => Promise<void>;
}) {
  const t = useT();
  const f = t.finance;
  const ft = f.tithe;
  const c = f.common;

  const [editingConfig, setEditingConfig] = useState(false);
  const [editValues, setEditValues] = useState<Record<string, string>>({});

  function startEditing() {
    const values: Record<string, string> = {};
    for (const cat of incomeCategories) {
      const cfg = titheConfig?.tithePercentByIncomeCategory?.[cat.id!];
      values[`tithe_${cat.id}`] = String(
        cfg?.tithe ?? titheConfig?.defaultTithe ?? 10,
      );
      values[`offering_${cat.id}`] = String(
        cfg?.offering ?? titheConfig?.defaultOffering ?? 0,
      );
    }
    values.defaultTithe = String(titheConfig?.defaultTithe ?? 10);
    values.defaultOffering = String(titheConfig?.defaultOffering ?? 0);
    values.destination = titheConfig?.destination ?? "Iglesia local";
    setEditValues(values);
    setEditingConfig(true);
  }

  async function saveConfig() {
    try {
      const newConfig: TitheConfig = {
        enabled: true,
        defaultTithe: Number(editValues.defaultTithe) || 10,
        defaultOffering: Number(editValues.defaultOffering) || 0,
        destination: editValues.destination || "Iglesia local",
        tithePercentByIncomeCategory: {},
      };
      for (const cat of incomeCategories) {
        const tithe = Number(editValues[`tithe_${cat.id}`]);
        const offering = Number(editValues[`offering_${cat.id}`]);
        if (
          tithe !== newConfig.defaultTithe ||
          offering !== newConfig.defaultOffering
        ) {
          newConfig.tithePercentByIncomeCategory[cat.id!] = { tithe, offering };
        }
      }
      await onSave(newConfig);
      setEditingConfig(false);
    } catch {
      toast.error(f.toasts.settingsSaveError);
    }
  }

  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-[11px] uppercase tracking-[0.08em] text-text-muted">
          {ft.configSection}
        </h3>
        {!editingConfig ? (
          <button
            type="button"
            onClick={startEditing}
            className="inline-flex items-center gap-1 text-[12px] text-text-muted hover:text-text"
          >
            <Pencil className="h-3 w-3" /> {ft.configure}
          </button>
        ) : (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={saveConfig}
              className="inline-flex items-center gap-1 text-[12px] text-brand hover:text-brand/80"
            >
              <Save className="h-3 w-3" /> {c.save}
            </button>
            <button
              type="button"
              onClick={() => setEditingConfig(false)}
              className="inline-flex items-center gap-1 text-[12px] text-text-muted hover:text-text"
            >
              <X className="h-3 w-3" /> {c.cancel}
            </button>
          </div>
        )}
      </div>

      {editingConfig && (
        <div className="mb-3 flex flex-wrap items-center gap-4 text-[12px] text-text-muted">
          <span>
            {ft.defaultTithe}
            <input
              type="number"
              min="0"
              max="100"
              step="0.5"
              value={editValues.defaultTithe ?? ""}
              onChange={(e) =>
                setEditValues((v) => ({ ...v, defaultTithe: e.target.value }))
              }
              className="ml-1 w-14 rounded border border-border px-2 py-0.5 text-center font-mono text-[13px]"
            />
            %
          </span>
          <span>
            {ft.defaultOffering}
            <input
              type="number"
              min="0"
              max="100"
              step="0.5"
              value={editValues.defaultOffering ?? ""}
              onChange={(e) =>
                setEditValues((v) => ({
                  ...v,
                  defaultOffering: e.target.value,
                }))
              }
              className="ml-1 w-14 rounded border border-border px-2 py-0.5 text-center font-mono text-[13px]"
            />
            %
          </span>
          <span>
            {ft.destinationLabel}
            <input
              type="text"
              value={editValues.destination ?? ""}
              onChange={(e) =>
                setEditValues((v) => ({ ...v, destination: e.target.value }))
              }
              className="ml-1 w-36 rounded border border-border px-2 py-0.5 text-[13px]"
            />
          </span>
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-border bg-surface">
        <table className="w-full text-left text-[13px]">
          <thead>
            <tr className="border-b border-border text-[11px] uppercase tracking-[0.06em] text-text-faint">
              <th className="px-4 py-2 font-medium">{c.category}</th>
              <th className="px-4 py-2 text-center font-medium">
                {ft.tithePercent}
              </th>
              <th className="px-4 py-2 text-center font-medium">
                {ft.offeringPercent}
              </th>
            </tr>
          </thead>
          <tbody>
            {incomeCategories.map((cat: any) => {
              const cfg = titheConfig?.tithePercentByIncomeCategory?.[cat.id!];
              const tithePct = cfg?.tithe ?? titheConfig?.defaultTithe ?? 10;
              const offeringPct =
                cfg?.offering ?? titheConfig?.defaultOffering ?? 0;

              return (
                <tr key={cat.id} className="border-b border-border/30">
                  <td className="px-4 py-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      {cat.name}
                    </div>
                  </td>
                  <td className="px-4 py-2 text-center">
                    {editingConfig ? (
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        value={editValues[`tithe_${cat.id}`] ?? tithePct}
                        onChange={(e) =>
                          setEditValues((v) => ({
                            ...v,
                            [`tithe_${cat.id}`]: e.target.value,
                          }))
                        }
                        className="w-16 rounded border border-border px-2 py-0.5 text-center font-mono text-[13px]"
                      />
                    ) : (
                      <span className="font-mono">{tithePct}%</span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-center">
                    {editingConfig ? (
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        value={editValues[`offering_${cat.id}`] ?? offeringPct}
                        onChange={(e) =>
                          setEditValues((v) => ({
                            ...v,
                            [`offering_${cat.id}`]: e.target.value,
                          }))
                        }
                        className="w-16 rounded border border-border px-2 py-0.5 text-center font-mono text-[13px]"
                      />
                    ) : (
                      <span className="font-mono">{offeringPct}%</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
