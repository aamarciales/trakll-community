import { useState } from "react";
import { format } from "date-fns";
import { Archive, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@finance/components/ui/button";
import { FinanceConfirmDialog } from "@finance/components/ui/confirm-dialog";
import { Input } from "@finance/components/ui/input";
import { FinanceCurrencySelect } from "@finance/components/settings/FinanceCurrencySelect";
import { useAccounts } from "@finance/hooks/useAccounts";
import type { Currency, FinanceAccount } from "@finance/types/domain";
import type { FinanceCurrencyCode } from "@timeflow/shared";
import { fmt, useT } from "../../../../lib/i18n";

export function AccountsSettings() {
  const f = useT().finance;
  const { accounts, create, update, archive } = useAccounts();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<FinanceAccount | null>(
    null,
  );
  const [name, setName] = useState("");
  const [institution, setInstitution] = useState("");
  const [currency, setCurrency] = useState<Currency>("COP");
  const [openingBalance, setOpeningBalance] = useState("");
  const [openingBalanceDate, setOpeningBalanceDate] = useState(() =>
    format(new Date(), "yyyy-MM-dd"),
  );

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setName("");
    setInstitution("");
    setCurrency("COP");
    setOpeningBalance("");
    setOpeningBalanceDate(format(new Date(), "yyyy-MM-dd"));
  }

  function startCreate() {
    closeForm();
    setShowForm(true);
  }

  function startEdit(account: FinanceAccount) {
    setEditingId(account.id);
    setName(account.name);
    setInstitution(account.institution ?? "");
    setCurrency(account.currency);
    setOpeningBalance(String(account.openingBalance));
    setOpeningBalanceDate(account.openingBalanceDate);
    setShowForm(true);
  }

  async function save() {
    if (!name.trim() || openingBalance === "") return;
    try {
      const body = {
        name: name.trim(),
        institution: institution.trim() || null,
        currency,
        openingBalance: Number(openingBalance),
        openingBalanceDate,
      };
      if (editingId) {
        await update.mutateAsync({ id: editingId, ...body });
        toast.success(f.toasts.accountUpdated);
      } else {
        await create.mutateAsync(body);
        toast.success(f.toasts.accountCreated);
      }
      closeForm();
    } catch {
      toast.error(f.toasts.accountError);
    }
  }

  async function confirmArchive() {
    if (!archiveTarget) return;
    try {
      await archive.mutateAsync(archiveTarget.id);
      if (editingId === archiveTarget.id) closeForm();
      toast.success(f.toasts.accountArchived);
    } catch {
      toast.error(f.toasts.accountArchiveError);
    }
  }

  const saving = create.isPending || update.isPending;

  return (
    <div className="space-y-3">
      {accounts.map((account) => (
        <div
          key={account.id}
          className="flex items-center gap-3 rounded-lg border border-border bg-surface-2/40 px-4 py-3"
        >
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium">{account.name}</p>
            <p className="mt-1 text-[11px] text-text-faint">
              {account.institution || f.settings.accountInstitutionMissing} ·{" "}
              {account.openingBalanceDate}
            </p>
          </div>
          <span className="font-mono text-sm tabular-nums">
            {new Intl.NumberFormat(undefined, {
              style: "currency",
              currency: account.currency,
            }).format(account.currentBalance)}
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-text-muted"
            aria-label={fmt(f.settings.editAccountNamed, {
              name: account.name,
            })}
            onClick={() => startEdit(account)}
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-text-muted hover:text-danger-strong"
            aria-label={fmt(f.settings.archiveAccountNamed, {
              name: account.name,
            })}
            onClick={() => setArchiveTarget(account)}
          >
            <Archive className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      ))}
      {showForm && (
        <div className="grid gap-3 rounded-lg border border-border p-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-xs font-medium">
            <span>{f.settings.accountName}</span>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={f.settings.accountName}
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium">
            <span>{f.settings.accountInstitution}</span>
            <Input
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder={f.settings.accountInstitution}
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium">
            <span>{f.settings.openingBalance}</span>
            <Input
              type="number"
              step="any"
              inputMode="decimal"
              value={openingBalance}
              onChange={(e) => setOpeningBalance(e.target.value)}
              placeholder={f.settings.openingBalance}
              className="font-mono"
            />
            <span className="block text-[11px] font-normal leading-relaxed text-text-muted">
              {f.settings.openingBalanceHint}
            </span>
          </label>
          <label className="space-y-1.5 text-xs font-medium">
            <span>{f.settings.accountCurrency}</span>
            <FinanceCurrencySelect
              value={currency as FinanceCurrencyCode}
              onValueChange={(value) => setCurrency(value as Currency)}
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium">
            <span>{f.settings.openingBalanceDate}</span>
            <Input
              type="date"
              value={openingBalanceDate}
              onChange={(e) => setOpeningBalanceDate(e.target.value)}
            />
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={closeForm} disabled={saving}>
              {f.common.cancel}
            </Button>
            <Button onClick={save} disabled={saving}>
              {saving ? f.common.saving : f.common.save}
            </Button>
          </div>
        </div>
      )}
      {!showForm && (
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={startCreate}
        >
          <Plus className="h-3.5 w-3.5" /> {f.settings.addAccount}
        </Button>
      )}
      <FinanceConfirmDialog
        open={archiveTarget != null}
        title={fmt(f.settings.archiveAccountTitle, {
          name: archiveTarget?.name ?? "",
        })}
        message={f.settings.archiveAccountDescription}
        destructive
        loading={archive.isPending}
        onConfirm={confirmArchive}
        onClose={() => setArchiveTarget(null)}
      />
    </div>
  );
}
