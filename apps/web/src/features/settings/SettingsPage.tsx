import { useEffect, useMemo, useState } from "react";
import { useClerk, useUser } from "@clerk/react";
import {
  Check,
  User,
  Building2,
  Receipt,
  Bell,
  Shield,
  ChevronDown,
  LayoutGrid,
} from "lucide-react";
import { CURRENCIES } from "@timeflow/shared";
import { LanguageSelector } from "../../components/LanguageSelector";
import { TfTopbar } from "../../components/tf/TfTopbar";
import { TfToggle } from "../../components/tf/TfToggle";
import { currencyRateAffix } from "../../lib/format-display";
import { cn } from "../../lib/cn";
import { useT } from "../../lib/i18n";
import { defaultAppSettings } from "@timeflow/shared";
import { loadCachedSettings, type AppSettings } from "./settings-storage";
import { useSaveSettings, useSettingsQuery } from "./hooks/useSettings";
import { SyncOutboxSection } from "./components/SyncOutboxSection";
import { useSettingsSectionNav } from "../../hooks/useSettingsSectionNav";
import { SuitePreferencesSection } from "../../components/SuitePreferencesSection";

const CURRENCY_LABELS: Record<string, string> = {
  EUR: "Euro (€)",
  USD: "US Dollar ($)",
  GBP: "British Pound (£)",
  COP: "Peso colombiano (COL$)",
  ARS: "Peso argentino (AR$)",
  MXN: "Peso mexicano (MX$)",
};

export function SettingsPage() {
  const t = useT();
  const NAV = useMemo(
    () => [
      {
        id: "app" as const,
        label: t.onboarding.settingsTitle,
        icon: LayoutGrid,
        target: "settings-app",
      },
      {
        id: "profile" as const,
        label: t.settings.profile,
        icon: User,
        target: "settings-profile",
      },
      {
        id: "business" as const,
        label: t.settings.business,
        icon: Building2,
        target: "settings-business",
      },
      {
        id: "billing" as const,
        label: t.settings.billing,
        icon: Receipt,
        target: "settings-billing",
      },
      {
        id: "notifications" as const,
        label: t.settings.preferences,
        icon: Bell,
        target: "settings-notifications",
      },
      {
        id: "account" as const,
        label: t.settings.account,
        icon: Shield,
        target: "settings-account",
      },
    ],
    [t],
  );
  const { user, isLoaded } = useUser();
  const { signOut } = useClerk();
  const { activeSection, scrollRef, scrollToSection } = useSettingsSectionNav(
    NAV,
    "app",
  );
  const [form, setForm] = useState<AppSettings>(() => defaultAppSettings());
  const settingsQuery = useSettingsQuery();
  const saveSettings = useSaveSettings();

  useEffect(() => {
    const saved = settingsQuery.data?.settings ?? loadCachedSettings();
    const next = { ...saved };
    if (user?.fullName && !next.displayName) {
      next.displayName = user.fullName;
    }
    setForm(next);
  }, [user?.fullName, settingsQuery.data]);

  function handleSave() {
    saveSettings.mutate(form);
  }

  const avatarUrl = user?.imageUrl;
  const initials =
    (user?.fullName ?? user?.firstName ?? "?").charAt(0).toUpperCase() || "?";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <TfTopbar
        title={t.settings.title}
        subtitle={t.settings.subtitle}
        actions={
          <button
            type="button"
            className="btn btn-dark hover lift"
            onClick={handleSave}
          >
            <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden />
            {t.settings.saveChanges}
          </button>
        }
      />

      <div className="tf-body tf-settings-layout flex-1 min-h-0">
        <div className="tf-settings-nav-shell">
          <nav className="tf-settings-nav" aria-label={t.settings.title}>
            {NAV.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-settings-tab={item.id}
                  aria-current={
                    activeSection === item.id ? "location" : undefined
                  }
                  className={cn(activeSection === item.id && "on")}
                  onClick={() => scrollToSection(item.target, item.id)}
                >
                  <Icon
                    className="tf-settings-nav-icon shrink-0"
                    strokeWidth={1.9}
                    aria-hidden
                  />
                  <span className="tf-settings-nav-label">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div ref={scrollRef} className="tf-settings-scroll scroll">
          <div className="tf-settings-content">
            <SuitePreferencesSection className="mb-4" />

            <section
              id="settings-profile"
              className="card p-[22px] tf-settings-section"
            >
              <span className="tf-section-heading">{t.settings.profile}</span>
              {!isLoaded ? (
                <p className="text-sm text-[var(--ink-3)]">
                  {t.common.loading}
                </p>
              ) : (
                <>
                  <div className="flex items-center gap-4">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt="" className="avatar-lg" />
                    ) : (
                      <div className="avatar-lg">{initials}</div>
                    )}
                    <div className="flex gap-2.5">
                      <button
                        type="button"
                        className="btn btn-light btn-sm hover"
                      >
                        {t.settings.changePhoto}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm hover"
                        style={{ color: "var(--ink-3)" }}
                      >
                        {t.settings.removePhoto}
                      </button>
                    </div>
                  </div>
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div className="field">
                      <label>{t.settings.displayName}</label>
                      <input
                        className="input"
                        value={form.displayName}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            displayName: e.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="field">
                      <label>{t.settings.email}</label>
                      <input
                        className="input"
                        readOnly
                        value={user?.primaryEmailAddress?.emailAddress ?? "—"}
                      />
                    </div>
                  </div>
                  <div className="field">
                    <label>{t.settings.role}</label>
                    <input
                      className="input"
                      placeholder={t.settings.rolePlaceholder}
                      value={form.role}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, role: e.target.value }))
                      }
                    />
                  </div>
                </>
              )}
            </section>

            <section
              id="settings-business"
              className="card p-[22px] tf-settings-section"
            >
              <span className="tf-section-heading">{t.settings.business}</span>
              <div className="grid gap-3.5 sm:grid-cols-[1.4fr_1fr]">
                <div className="field">
                  <label>{t.settings.businessName}</label>
                  <input
                    className="input"
                    value={form.businessName}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, businessName: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label>{t.settings.taxId}</label>
                  <input
                    className="input fig"
                    value={form.taxId}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, taxId: e.target.value }))
                    }
                  />
                </div>
              </div>
              <div className="field">
                <label>{t.settings.address}</label>
                <input
                  className="input"
                  value={form.businessAddress}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, businessAddress: e.target.value }))
                  }
                />
              </div>
            </section>

            <section
              id="settings-billing"
              className="card p-[22px] tf-settings-section"
            >
              <span className="tf-section-heading">{t.settings.billing}</span>
              <div className="flex items-center gap-3 border-b border-[var(--line)] pb-4">
                <div className="flex-1">
                  <p className="text-[13.5px] font-semibold">
                    {t.settings.taxesEnabled}
                  </p>
                  <p className="text-xs text-[var(--ink-2)]">
                    {t.settings.taxesEnabledHint}
                  </p>
                </div>
                <TfToggle
                  checked={form.taxesEnabled}
                  onChange={(v) => setForm((f) => ({ ...f, taxesEnabled: v }))}
                  aria-label={t.settings.taxesEnabled}
                />
              </div>
              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                <div className="field">
                  <label>{t.settings.defaultRate}</label>
                  <div className="input-affix">
                    <input
                      className="input fig"
                      inputMode="decimal"
                      value={form.defaultRate}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, defaultRate: e.target.value }))
                      }
                    />
                    <span className="affix">
                      {currencyRateAffix(form.defaultCurrency)}
                    </span>
                  </div>
                </div>
                <div className="field">
                  <label>{t.settings.defaultCurrency}</label>
                  <div className="input relative flex cursor-pointer items-center">
                    <select
                      className="absolute inset-0 cursor-pointer opacity-0"
                      value={form.defaultCurrency}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          defaultCurrency: e.target
                            .value as AppSettings["defaultCurrency"],
                        }))
                      }
                    >
                      {CURRENCIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <span className="flex-1">
                      {CURRENCY_LABELS[form.defaultCurrency] ??
                        form.defaultCurrency}
                    </span>
                    <ChevronDown
                      className="h-4 w-4 rotate-[-90deg] text-[var(--ink-3)]"
                      aria-hidden
                    />
                  </div>
                </div>
                <div
                  className={cn("field", !form.taxesEnabled && "opacity-50")}
                >
                  <label>{t.settings.vat}</label>
                  <div className="input-affix">
                    <input
                      className="input fig"
                      inputMode="decimal"
                      value={form.vatPercent}
                      disabled={!form.taxesEnabled}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, vatPercent: e.target.value }))
                      }
                    />
                    <span className="affix">%</span>
                  </div>
                </div>
                <div
                  className={cn("field", !form.taxesEnabled && "opacity-50")}
                >
                  <label>{t.settings.irpf}</label>
                  <div className="input-affix">
                    <input
                      className="input fig"
                      inputMode="decimal"
                      value={form.irpfPercent}
                      disabled={!form.taxesEnabled}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, irpfPercent: e.target.value }))
                      }
                    />
                    <span className="affix">%</span>
                  </div>
                </div>
              </div>
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="field">
                  <label>{t.settings.invoicePrefix}</label>
                  <input
                    className="input fig max-w-[160px]"
                    value={form.invoicePrefix}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, invoicePrefix: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label>{t.settings.paymentTerms}</label>
                  <div className="input-affix max-w-[160px]">
                    <input
                      className="input fig"
                      inputMode="numeric"
                      value={form.paymentTermsDays}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          paymentTermsDays: e.target.value,
                        }))
                      }
                    />
                    <span className="affix">{t.settings.daysSuffix}</span>
                  </div>
                </div>
              </div>
              <div className="field">
                <label>{t.settings.bankAccount}</label>
                <textarea
                  className="input min-h-[140px] resize-y leading-relaxed"
                  placeholder={t.settings.bankAccountPlaceholder}
                  value={form.bankAccount}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, bankAccount: e.target.value }))
                  }
                />
              </div>
            </section>

            <section
              id="settings-notifications"
              className="card flex flex-col gap-1 p-[22px] tf-settings-section"
            >
              <span className="eyebrow mb-2 text-[10.5px]">
                {t.settings.preferences}
              </span>
              <div className="border-b border-[var(--line)] py-[11px]">
                <LanguageSelector />
              </div>
              <div className="flex items-center gap-3 border-b border-[var(--line)] py-[11px]">
                <div className="flex-1">
                  <p className="text-[13.5px] font-semibold">
                    {t.settings.notifyTimer}
                  </p>
                  <p className="text-xs text-[var(--ink-2)]">
                    {t.settings.notifyTimerHint}
                  </p>
                </div>
                <TfToggle
                  checked={form.notifyTimer}
                  onChange={(v) => setForm((f) => ({ ...f, notifyTimer: v }))}
                  aria-label={t.settings.notifyTimer}
                />
              </div>
              <div className="flex items-center gap-3 border-b border-[var(--line)] py-[11px]">
                <div className="flex-1">
                  <p className="text-[13.5px] font-semibold">
                    {t.settings.notifyWeekly}
                  </p>
                  <p className="text-xs text-[var(--ink-2)]">
                    {t.settings.notifyWeeklyHint}
                  </p>
                </div>
                <TfToggle
                  checked={form.notifyWeekly}
                  onChange={(v) => setForm((f) => ({ ...f, notifyWeekly: v }))}
                  aria-label={t.settings.notifyWeekly}
                />
              </div>
              <div className="flex items-center gap-3 py-[11px]">
                <div className="flex-1">
                  <p className="text-[13.5px] font-semibold">
                    {t.settings.notifyOverdue}
                  </p>
                  <p className="text-xs text-[var(--ink-2)]">
                    {t.settings.notifyOverdueHint}
                  </p>
                </div>
                <TfToggle
                  checked={form.notifyOverdue}
                  onChange={(v) => setForm((f) => ({ ...f, notifyOverdue: v }))}
                  aria-label={t.settings.notifyOverdue}
                />
              </div>
            </section>

            <SyncOutboxSection />

            <section
              id="settings-account"
              className="card flex flex-col gap-3 p-[22px] tf-settings-section"
            >
              <span className="tf-section-heading">{t.settings.account}</span>
              <div>
                <button
                  type="button"
                  className="btn btn-light hover"
                  style={{ color: "var(--stop)" }}
                  onClick={() => void signOut()}
                >
                  {t.settings.signOut}
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
