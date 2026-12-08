import { useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Show, useAuth, useUser } from "@clerk/react";
import { toast } from "sonner";
import { Landmark, Timer } from "lucide-react";
import {
  defaultAppSettings,
  normalizeSuitePreferences,
  primarySuitePath,
  type SuiteId,
} from "@timeflow/shared";
import { useSaveSettings } from "../settings/hooks/useSettings";
import { useSuitePreferences } from "../../hooks/useSuitePreferences";
import {
  cacheSettings,
  loadCachedSettings,
} from "../settings/settings-storage";
import { useT } from "../../lib/i18n";
import { cn } from "../../lib/cn";

type Choice = "trak" | "finance" | "both";

export function SuiteOnboardingPage() {
  const { isLoaded } = useAuth();

  if (!isLoaded) {
    return (
      <div className="tf-stage flex min-h-dvh items-center justify-center">
        <p className="text-sm text-[var(--ink-2)]">…</p>
      </div>
    );
  }

  return (
    <>
      <Show when="signed-out">
        <Navigate to="/" replace />
      </Show>
      <Show when="signed-in">
        <SuiteOnboardingForm />
      </Show>
    </>
  );
}

function SuiteOnboardingForm() {
  const t = useT();
  const o = t.onboarding;
  const navigate = useNavigate();
  const { user } = useUser();
  const saveSettings = useSaveSettings();
  const { loading, needsOnboarding, primaryHomePath } = useSuitePreferences();
  const [choice, setChoice] = useState<Choice | null>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [primary, setPrimary] = useState<SuiteId>("trak");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (choice !== "both") setStep(1);
  }, [choice]);

  const options = useMemo(
    () =>
      [
        {
          id: "trak" as const,
          title: o.trakOnlyTitle,
          description: o.trakOnlyDescription,
          icon: Timer,
        },
        {
          id: "finance" as const,
          title: o.financeOnlyTitle,
          description: o.financeOnlyDescription,
          icon: Landmark,
        },
        {
          id: "both" as const,
          title: o.bothTitle,
          description: o.bothDescription,
          icon: null,
        },
      ] as const,
    [o],
  );

  if (!loading && !needsOnboarding) {
    return <Navigate to={primaryHomePath} replace />;
  }

  async function finish(primarySuite: SuiteId, suitesEnabled: SuiteId[]) {
    setSaving(true);
    try {
      const normalized = normalizeSuitePreferences(suitesEnabled, primarySuite);
      const base = loadCachedSettings();
      const payload = {
        ...defaultAppSettings(),
        ...base,
        displayName: base.displayName || user?.fullName || "",
        suiteOnboardingCompleted: true,
        suitesEnabled: normalized.suitesEnabled,
        primarySuite: normalized.primarySuite,
      };
      cacheSettings(payload);
      const res = await saveSettings.mutateAsync(payload);
      navigate(primarySuitePath(res.settings), { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : o.saveError);
    } finally {
      setSaving(false);
    }
  }

  function handleContinue() {
    if (!choice || saving) return;
    if (choice === "both" && step === 1) {
      setStep(2);
      return;
    }
    const suitesEnabled: SuiteId[] =
      choice === "both" ? ["trak", "finance"] : [choice];
    const primarySuite = choice === "both" ? primary : choice;
    void finish(primarySuite, suitesEnabled);
  }

  const showPrimaryStep = choice === "both" && step === 2;

  return (
    <div className="tf-stage min-h-dvh">
      <div className="tf-frame flex min-h-dvh items-center justify-center p-6">
        <div className="w-full max-w-lg rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
          <p className="mb-1 text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">
            {o.eyebrow}
          </p>
          <h1 className="mb-2 text-xl font-semibold text-[var(--text)]">
            {showPrimaryStep ? o.primaryTitle : o.title}
          </h1>
          <p className="mb-6 text-sm text-[var(--text-muted)]">
            {showPrimaryStep ? o.primarySubtitle : o.subtitle}
          </p>

          {!showPrimaryStep ? (
            <div className="space-y-3">
              {options.map((opt) => {
                const Icon = opt.icon;
                const selected = choice === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={cn(
                      "flex w-full items-start gap-3 rounded-[var(--radius-card)] border p-4 text-left transition-colors",
                      selected
                        ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                        : "border-[var(--border)] hover:border-[var(--border-strong)]",
                    )}
                    onClick={() => setChoice(opt.id)}
                  >
                    {Icon ? (
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-2)]">
                        <Icon
                          className="h-[18px] w-[18px] text-[var(--text)]"
                          strokeWidth={2}
                          aria-hidden
                        />
                      </span>
                    ) : (
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-2)] text-xs font-semibold">
                        2×
                      </span>
                    )}
                    <span>
                      <span className="block text-sm font-medium text-[var(--text)]">
                        {opt.title}
                      </span>
                      <span className="mt-0.5 block text-sm text-[var(--text-muted)]">
                        {opt.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              {(
                [
                  { id: "trak" as const, label: o.trakPrimary, icon: Timer },
                  {
                    id: "finance" as const,
                    label: o.financePrimary,
                    icon: Landmark,
                  },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                const selected = primary === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={cn(
                      "flex w-full items-center gap-3 rounded-[var(--radius-card)] border p-4 text-left transition-colors",
                      selected
                        ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                        : "border-[var(--border)] hover:border-[var(--border-strong)]",
                    )}
                    onClick={() => setPrimary(opt.id)}
                  >
                    <Icon
                      className="h-[18px] w-[18px] text-[var(--text)]"
                      strokeWidth={2}
                      aria-hidden
                    />
                    <span className="text-sm font-medium text-[var(--text)]">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-6 flex justify-end gap-2">
            {showPrimaryStep ? (
              <button
                type="button"
                className="rounded-[var(--radius-btn)] px-4 py-2 text-sm text-[var(--text-muted)] hover:text-[var(--text)]"
                onClick={() => setStep(1)}
                disabled={saving}
              >
                {o.back}
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn-dark disabled:!cursor-not-allowed disabled:!opacity-40"
              disabled={saving || !choice}
              onClick={handleContinue}
            >
              {saving
                ? o.saving
                : choice === "both" && step === 1
                  ? o.continue
                  : o.start}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
