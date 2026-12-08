import { useState, useEffect, useCallback, useMemo } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  Check,
  Download,
  Trash2,
  FileUp,
  LayoutGrid,
  Bell,
  Coins,
  Wallet,
  Heart,
  ScanLine,
  Database,
  Shield,
} from "lucide-react";
import { useClerk } from "@clerk/react";
import { PageHeader } from "@finance/components/layout/PageHeader";
import { cn } from "../../../lib/cn";
import { useSettingsSectionNav } from "../../../hooks/useSettingsSectionNav";
import { Button } from "@finance/components/ui/button";
import { Input } from "@finance/components/ui/input";
import { Label } from "@finance/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@finance/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@finance/components/ui/alert-dialog";
import { Checkbox } from "@finance/components/ui/checkbox";
import { useQueryClient } from "@tanstack/react-query";
import {
  useSettings,
  normalizeFinanceSettings,
} from "@finance/hooks/useSettings";
import { useApi } from "@finance/lib/api";
import { ImportJsonDialog } from "@finance/components/settings/ImportJsonDialog";
import {
  FinanceCurrencySelect,
  FINANCE_COUNTRY_PRESETS,
  getSecondaryFxSourceLabel,
} from "@finance/components/settings/FinanceCurrencySelect";
import { useOcrQuota } from "@finance/hooks/useOcrQuota";
import { LanguageSelector } from "../../../components/LanguageSelector";
import { SuitePreferencesSection } from "../../../components/SuitePreferencesSection";
import { AccountsSettings } from "@finance/components/settings/AccountsSettings";
import { useT, fmt } from "../../../lib/i18n";
import type { FinanceSettings, Currency } from "@finance/types/domain";
import type { FinanceCurrencyCode } from "@timeflow/shared";
export default function SettingsPage() {
  const t = useT();
  const f = t.finance;
  const c = f.common;
  const { settings: serverSettings, loading, setSetting } = useSettings();
  const [confirmClear, setConfirmClear] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const api = useApi();
  const queryClient = useQueryClient();
  const { signOut } = useClerk();

  const { data: ocrQuota } = useOcrQuota();

  const NAV = useMemo(
    () => [
      {
        id: "app",
        label: t.onboarding.settingsTitle,
        icon: LayoutGrid,
        target: "settings-app",
      },
      {
        id: "preferences",
        label: t.settings.preferences,
        icon: Bell,
        target: "settings-finance-preferences",
      },
      {
        id: "currencies",
        label: f.settings.currencies,
        icon: Coins,
        target: "settings-finance-currencies",
      },
      {
        id: "capital",
        label: f.settings.availableCapital,
        icon: Wallet,
        target: "settings-finance-capital",
      },
      {
        id: "tithe",
        label: f.settings.titheSection,
        icon: Heart,
        target: "settings-finance-tithe",
      },
      {
        id: "import",
        label: f.settings.smartImport,
        icon: ScanLine,
        target: "settings-finance-import",
      },
      {
        id: "data",
        label: f.settings.dataPrivacy,
        icon: Database,
        target: "settings-finance-data",
      },
      {
        id: "account",
        label: t.settings.account,
        icon: Shield,
        target: "settings-finance-account",
      },
    ],
    [
      f.settings,
      t.onboarding.settingsTitle,
      t.settings.account,
      t.settings.preferences,
    ],
  );

  const { activeSection, scrollRef, scrollToSection } = useSettingsSectionNav(
    NAV,
    "app",
    true,
  );

  // Local state buffer
  const [local, setLocal] = useState<FinanceSettings | null>(null);

  useEffect(() => {
    if (!serverSettings) return;
    setLocal((prev) =>
      prev ? prev : normalizeFinanceSettings(serverSettings),
    );
  }, [serverSettings]);

  const dirty =
    local !== null &&
    serverSettings !== null &&
    JSON.stringify(local) !== JSON.stringify(serverSettings);

  const updateLocal = useCallback(
    <K extends keyof FinanceSettings>(key: K, value: FinanceSettings[K]) => {
      setLocal((prev) => (prev ? { ...prev, [key]: value } : prev));
    },
    [],
  );

  async function handleSave() {
    if (!local || !serverSettings) return;
    setSaving(true);
    try {
      // Find changed keys and save them
      const keys = Object.keys(local) as (keyof FinanceSettings)[];
      for (const key of keys) {
        if (
          JSON.stringify(local[key]) !== JSON.stringify(serverSettings[key])
        ) {
          await setSetting(key, local[key]);
        }
      }
      toast.success(f.toasts.settingsSaved);
    } catch {
      toast.error(f.toasts.settingsSaveError);
    } finally {
      setSaving(false);
    }
  }

  if (loading || !local) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <PageHeader title={f.settings.title} subtitle={f.settings.subtitle} />
        <div className="py-10 text-center text-[var(--text-muted)]">
          {c.loading}
        </div>
      </div>
    );
  }

  async function handleExport() {
    const data: Record<string, unknown> = {};
    const endpoints = [
      "transactions",
      "categories",
      "invoices",
      "invoice-items",
      "goals",
      "debts",
      "settings",
      "tithe-payments",
    ] as const;
    const labels = [
      "transactions",
      "categories",
      "invoices",
      "invoiceItems",
      "goals",
      "debts",
      "settings",
      "tithePayments",
    ] as const;

    for (let i = 0; i < endpoints.length; i++) {
      const label = labels[i]!;
      const endpoint = endpoints[i]!;
      try {
        data[label] = await api.get(`/${endpoint}`);
      } catch {
        data[label] = [];
      }
    }

    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `patrimonio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(f.toasts.exportComplete);
  }

  async function handleClear() {
    try {
      await api.post("/admin/wipe-my-data", {});
      await api.post("/admin/seed-system-categories", {});
      await queryClient.invalidateQueries();
      setConfirmClear(false);
      setLocal(null);
      toast.success(f.toasts.dataDeleted);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : f.toasts.dataDeleteError,
      );
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PageHeader
        title={f.settings.title}
        subtitle={f.settings.subtitle}
        actions={
          <button
            type="button"
            className="btn btn-dark hover lift disabled:!cursor-not-allowed disabled:!opacity-40"
            disabled={!dirty || saving}
            onClick={() => void handleSave()}
          >
            <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden />
            {saving ? c.saving : f.settings.saveChanges}
          </button>
        }
      />

      <div className="tf-body tf-settings-layout flex-1 min-h-0">
        <div className="tf-settings-nav-shell">
          <nav className="tf-settings-nav" aria-label={f.settings.title}>
            {NAV.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-settings-tab={item.id}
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
              id="settings-finance-preferences"
              className="card p-[22px] tf-settings-section"
            >
              <span className="eyebrow text-[10.5px]">
                {t.settings.preferences}
              </span>
              <div className="border-b border-[var(--line)] py-[11px]">
                <LanguageSelector />
              </div>
            </section>

            <section
              id="settings-finance-currencies"
              className="card p-[22px] tf-settings-section"
            >
              <span className="eyebrow text-[10.5px]">
                {f.settings.currencies}
              </span>
              <p className="mb-4 text-sm text-[var(--text-muted)]">
                {f.settings.currenciesHint}
              </p>
              <div className="space-y-4">
                <FieldGroup label={f.settings.country}>
                  <p className="mb-1 text-[11px] text-text-muted">
                    {f.settings.countryHint}
                  </p>
                  <Select
                    value={local.countryCode ?? ""}
                    onValueChange={(v) => {
                      const preset = FINANCE_COUNTRY_PRESETS.find(
                        (p) => p.countryCode === v,
                      );
                      updateLocal("countryCode", v);
                      if (preset) {
                        updateLocal("secondaryCurrency", preset.currency);
                        updateLocal("fxRateOverride", undefined);
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={f.settings.selectCountry} />
                    </SelectTrigger>
                    <SelectContent>
                      {FINANCE_COUNTRY_PRESETS.map((p) => (
                        <SelectItem key={p.countryCode} value={p.countryCode}>
                          {p.labelEs} ({p.currency})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FieldGroup>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FieldGroup label={f.settings.baseCurrency}>
                    <FinanceCurrencySelect
                      value={local.baseCurrency as FinanceCurrencyCode}
                      onValueChange={(v) =>
                        updateLocal("baseCurrency", v as Currency)
                      }
                    />
                  </FieldGroup>
                  <FieldGroup label={f.settings.secondaryCurrency}>
                    <FinanceCurrencySelect
                      value={local.secondaryCurrency as FinanceCurrencyCode}
                      localOnly
                      onValueChange={(v) => {
                        updateLocal("secondaryCurrency", v as Currency);
                        const preset = FINANCE_COUNTRY_PRESETS.find(
                          (p) => p.currency === v,
                        );
                        if (preset)
                          updateLocal("countryCode", preset.countryCode);
                      }}
                    />
                  </FieldGroup>
                </div>
                <FieldGroup label={f.settings.fxSource}>
                  <p className="text-[13px] text-text-muted">
                    {getSecondaryFxSourceLabel(
                      local.secondaryCurrency as FinanceCurrencyCode,
                    )}
                  </p>
                  <p className="text-[11px] text-text-muted">
                    {f.settings.fxSourceHint}
                  </p>
                </FieldGroup>
                <FieldGroup label={f.settings.fxOverride}>
                  <Input
                    type="number"
                    step="any"
                    className="font-mono"
                    placeholder={fmt(f.settings.fxOverridePlaceholder, {
                      currency: local.secondaryCurrency,
                    })}
                    value={local.fxRateOverride ?? ""}
                    onChange={(e) => {
                      const raw = e.target.value;
                      updateLocal(
                        "fxRateOverride",
                        raw ? Number(raw) : undefined,
                      );
                    }}
                  />
                  <p className="text-[11px] text-text-muted">
                    {f.settings.fxOverrideHint}
                  </p>
                </FieldGroup>
              </div>
            </section>

            <section
              id="settings-finance-capital"
              className="card p-[22px] tf-settings-section"
            >
              <span className="eyebrow text-[10.5px]">
                {f.settings.availableCapital}
              </span>
              <p className="mb-4 text-sm text-[var(--text-muted)]">
                {f.settings.capitalHint}
              </p>
              <AccountsSettings />
            </section>

            <section
              id="settings-finance-tithe"
              className="card p-[22px] tf-settings-section"
            >
              <span className="eyebrow text-[10.5px]">
                {f.settings.titheSection}
              </span>
              <p className="mb-4 text-sm text-[var(--text-muted)]">
                {f.settings.titheEnableHint}
              </p>
              <div className="space-y-4">
                <label className="flex items-start gap-3 cursor-pointer rounded-lg border border-border bg-surface-2/40 px-4 py-3">
                  <Checkbox
                    checked={local.titheConfig.enabled === true}
                    onCheckedChange={(checked) => {
                      updateLocal("titheConfig", {
                        ...local.titheConfig,
                        enabled: checked === true,
                      });
                    }}
                    className="mt-0.5"
                  />
                  <div>
                    <p className="text-[13px] font-medium">
                      {f.settings.titheEnableQuestion}
                    </p>
                    <p className="mt-1 text-[12px] text-text-muted">
                      {f.settings.titheEnableDescription}
                    </p>
                  </div>
                </label>

                {local.titheConfig.enabled && (
                  <Link
                    to="/finance/tithe"
                    className="inline-flex text-[13px] font-medium text-accent hover:underline"
                  >
                    {f.settings.titheConfigurePercents}
                  </Link>
                )}
              </div>
            </section>

            <section
              id="settings-finance-import"
              className="card p-[22px] tf-settings-section"
            >
              <span className="eyebrow text-[10.5px]">
                {f.settings.smartImport}
              </span>
              <p className="mb-4 text-sm text-[var(--text-muted)]">
                {ocrQuota?.unlimited
                  ? f.settings.smartImportHintUnlimited
                  : f.settings.smartImportHint}
              </p>
              <div className="space-y-4">
                <div className="rounded-lg border border-border bg-surface-2/40 px-4 py-3 text-[13px]">
                  <div className="font-medium">{f.settings.ocrQuota}</div>
                  {ocrQuota?.configured === false ? (
                    <div className="mt-1 text-text-muted">
                      {f.settings.ocrNotConfigured}
                    </div>
                  ) : ocrQuota?.unlimited ? (
                    <div className="mt-1 text-text-muted">
                      {f.settings.ocrQuotaUnlimited}
                    </div>
                  ) : (
                    <ul className="mt-2 space-y-1 text-text-muted">
                      <li>
                        {fmt(f.settings.ocrQuotaToday, {
                          remaining: ocrQuota?.daily.remaining ?? "—",
                          limit: ocrQuota?.daily.limit ?? 8,
                        })}
                      </li>
                      <li>
                        {fmt(f.settings.ocrQuotaWeek, {
                          remaining: ocrQuota?.weekly.remaining ?? "—",
                          limit: ocrQuota?.weekly.limit ?? 30,
                        })}
                      </li>
                      <li>
                        {fmt(f.settings.ocrQuotaMonth, {
                          remaining: ocrQuota?.monthly.remaining ?? "—",
                          limit: ocrQuota?.monthly.limit ?? 60,
                        })}
                      </li>
                    </ul>
                  )}
                </div>
                <FieldGroup label={f.settings.autoCategorize}>
                  <Select
                    value={local.autoCategorize ? "auto" : "manual"}
                    onValueChange={(v) =>
                      updateLocal("autoCategorize", v === "auto")
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">{c.automatic}</SelectItem>
                      <SelectItem value="manual">{c.manual}</SelectItem>
                    </SelectContent>
                  </Select>
                </FieldGroup>
              </div>
            </section>

            <section
              id="settings-finance-data"
              className="card p-[22px] tf-settings-section"
            >
              <span className="eyebrow text-[10.5px]">
                {f.settings.dataPrivacy}
              </span>
              <p className="mb-4 text-sm text-[var(--text-muted)]">
                {f.settings.dataPrivacyHint}
              </p>
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="outline"
                  className="gap-1.5"
                  onClick={handleExport}
                >
                  <Download className="h-4 w-4" /> {f.settings.exportData}
                </Button>
                <Button
                  variant="outline"
                  className="gap-1.5"
                  onClick={() => setImportOpen(true)}
                >
                  <FileUp className="h-4 w-4" /> {f.settings.importJson}
                </Button>
                <Button
                  variant="outline"
                  className="gap-1.5 text-danger-strong hover:text-danger-strong"
                  onClick={() => setConfirmClear(true)}
                >
                  <Trash2 className="h-4 w-4" /> {f.settings.deleteData}
                </Button>
              </div>
            </section>

            <section
              id="settings-finance-account"
              className="card flex flex-col gap-3 p-[22px] tf-settings-section"
            >
              <span className="eyebrow text-[10.5px]">
                {t.settings.account}
              </span>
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

      <AlertDialog open={confirmClear} onOpenChange={setConfirmClear}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{f.deleteDialog.deleteAllTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {f.settings.deleteAllBodyExtended}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{c.cancel}</AlertDialogCancel>
            <AlertDialogAction onClick={handleClear}>
              {f.deleteDialog.deleteAll}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ImportJsonDialog open={importOpen} onOpenChange={setImportOpen} />
    </div>
  );
}

function FieldGroup({
  label,
  children,
}: {
  label?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      {label && <Label className="text-[12px]">{label}</Label>}
      {children}
    </div>
  );
}
