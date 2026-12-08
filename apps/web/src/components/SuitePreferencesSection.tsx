import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  normalizeSuitePreferences,
  primarySuitePath,
  SUITE_IDS,
  type AppSettings,
  type SuiteId,
} from "@timeflow/shared";
import { TfToggle } from "./tf/TfToggle";
import { useT } from "../lib/i18n";
import { cn } from "../lib/cn";
import {
  useAppSettings,
  useSaveSettings,
} from "../features/settings/hooks/useSettings";

type SuitePreferencesSectionProps = {
  className?: string;
};

export function SuitePreferencesSection({
  className,
}: SuitePreferencesSectionProps) {
  const t = useT();
  const o = t.onboarding;
  const navigate = useNavigate();
  const saved = useAppSettings();
  const saveSettings = useSaveSettings();
  const [trakOn, setTrakOn] = useState(true);
  const [financeOn, setFinanceOn] = useState(true);
  const [primary, setPrimary] = useState<SuiteId>("trak");

  const savedEnabled = saved.suitesEnabled ?? [...SUITE_IDS];
  const savedTrak = savedEnabled.includes("trak");
  const savedFinance = savedEnabled.includes("finance");
  const savedPrimary = saved.primarySuite ?? "trak";

  const dirty =
    trakOn !== savedTrak ||
    financeOn !== savedFinance ||
    primary !== savedPrimary;

  useEffect(() => {
    if (dirty) return;
    setTrakOn(savedTrak);
    setFinanceOn(savedFinance);
    setPrimary(savedPrimary);
  }, [savedTrak, savedFinance, savedPrimary, dirty]);

  const bothEnabled = trakOn && financeOn;
  const canSave = trakOn || financeOn;

  const orderedSuites = useMemo(() => {
    const trakRow = {
      id: "trak" as const,
      label: o.enableTrak,
      hint: o.enableTrakHint,
      enabled: trakOn,
    };
    const financeRow = {
      id: "finance" as const,
      label: o.enableFinance,
      hint: o.enableFinanceHint,
      enabled: financeOn,
    };
    return primary === "finance"
      ? ([financeRow, trakRow] as const)
      : ([trakRow, financeRow] as const);
  }, [
    financeOn,
    o.enableFinance,
    o.enableFinanceHint,
    o.enableTrak,
    o.enableTrakHint,
    primary,
    trakOn,
  ]);

  const primaryOptions = useMemo(() => {
    const trakOpt = { id: "trak" as const, label: t.suite.track };
    const financeOpt = { id: "finance" as const, label: t.suite.finance };
    return primary === "finance"
      ? ([financeOpt, trakOpt] as const)
      : ([trakOpt, financeOpt] as const);
  }, [primary, t.suite.finance, t.suite.track]);

  async function handleSave() {
    const suitesEnabled: SuiteId[] = [
      ...(trakOn ? (["trak"] as const) : []),
      ...(financeOn ? (["finance"] as const) : []),
    ];
    const normalized = normalizeSuitePreferences(suitesEnabled, primary);
    const next: AppSettings = {
      ...saved,
      suiteOnboardingCompleted: true,
      suitesEnabled: normalized.suitesEnabled,
      primarySuite: normalized.primarySuite,
    };
    const res = await saveSettings.mutateAsync(next);
    const enabled = res.settings.suitesEnabled ?? [...SUITE_IDS];
    const home = primarySuitePath(res.settings);
    const onFinance = window.location.pathname.startsWith("/finance");
    const onTrak = !onFinance;
    if (
      (onTrak && !enabled.includes("trak")) ||
      (onFinance && !enabled.includes("finance"))
    ) {
      navigate(home, { replace: true });
    }
  }

  function toggleSuite(suite: SuiteId, enabled: boolean) {
    if (suite === "trak") {
      if (!enabled && !financeOn) return;
      setTrakOn(enabled);
      if (!enabled && primary === "trak") setPrimary("finance");
    } else {
      if (!enabled && !trakOn) return;
      setFinanceOn(enabled);
      if (!enabled && primary === "finance") setPrimary("trak");
    }
  }

  return (
    <section
      id="settings-app"
      className={cn("card p-[22px] tf-settings-section", className)}
      aria-labelledby="settings-app-heading"
    >
      <h2 id="settings-app-heading" className="eyebrow text-[10.5px] mb-1">
        {o.settingsTitle}
      </h2>
      <p className="mb-4 text-sm text-[var(--text-muted)]">
        {o.settingsHint}
      </p>

      <div className="space-y-4">
        {orderedSuites.map((row) => (
          <div
            key={row.id}
            className="flex items-center gap-3 border-b border-[var(--line)] py-[11px]"
          >
            <div className="flex-1">
              <p className="text-[13.5px] font-semibold">{row.label}</p>
              <p className="text-[12.5px] text-[var(--text-muted)]">
                {row.hint}
              </p>
            </div>
            <TfToggle
              checked={row.enabled}
              onChange={(v) => toggleSuite(row.id, v)}
              aria-label={row.label}
            />
          </div>
        ))}

        {bothEnabled ? (
          <div className="rounded-[var(--radius-card)] border border-[var(--border)] p-4">
            <p className="mb-3 text-sm font-medium text-[var(--text)]">
              {o.primaryLabel}
            </p>
            <div className="flex flex-wrap gap-2">
              {primaryOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={cn(
                    "rounded-[var(--radius-btn)] border px-3 py-1.5 text-sm transition-colors",
                    primary === opt.id
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text)]"
                      : "border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--border-strong)]",
                  )}
                  onClick={() => setPrimary(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {dirty ? (
        <button
          type="button"
          className="btn btn-dark mt-4 disabled:!cursor-not-allowed disabled:!opacity-40"
          disabled={!canSave || saveSettings.isPending}
          onClick={() => void handleSave()}
        >
          {t.settings.saveChanges}
        </button>
      ) : null}
    </section>
  );
}
