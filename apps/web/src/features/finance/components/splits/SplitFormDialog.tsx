import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { Plus, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@finance/components/ui/dialog";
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
import { useQuery } from "@tanstack/react-query";
import type { FinanceContact, SplitCreate } from "@timeflow/shared";
import { useApi } from "@finance/lib/api";
import { useAuthReady } from "@finance/hooks/useAuthReady";
import { useSettings } from "@finance/hooks/useSettings";
import { useFxRates } from "@finance/hooks/useFxRates";
import { useForex } from "@finance/hooks/useForex";
import { getEquivalentAmounts } from "@finance/lib/currency";
import type { Category, Currency } from "@finance/types/domain";
import { financeKeys } from "@finance/lib/query-keys";
import { useT } from "../../../../lib/i18n";

type ShareRow = { contactId: string; amount: string };

type SplitFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contacts: FinanceContact[];
  onSubmit: (body: SplitCreate) => Promise<void>;
};

export function SplitFormDialog({
  open,
  onOpenChange,
  contacts,
  onSubmit,
}: SplitFormDialogProps) {
  const t = useT();
  const s = t.finance.splits;
  const c = t.finance.common;
  const api = useApi();
  const authReady = useAuthReady();
  const { trm, secondaryCurrency } = useFxRates();
  const { settings } = useSettings();
  const { eurToUsd } = useForex();
  const baseCurrency = (settings?.baseCurrency ?? "USD") as Currency;

  const { data: categories = [] } = useQuery({
    queryKey: financeKeys.categories,
    queryFn: () => api.get<Category[]>("/categories"),
    enabled: authReady,
  });

  const expenseCategories = useMemo(
    () => categories.filter((cat) => cat.type === "expense"),
    [categories],
  );

  const [title, setTitle] = useState("");
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [totalAmount, setTotalAmount] = useState("");
  const [myShare, setMyShare] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [currency, setCurrency] = useState<Currency>(baseCurrency);
  const [shares, setShares] = useState<ShareRow[]>([
    { contactId: "", amount: "" },
  ]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle("");
    setDate(format(new Date(), "yyyy-MM-dd"));
    setTotalAmount("");
    setMyShare("");
    setCategoryId(expenseCategories[0] ? String(expenseCategories[0].id) : "");
    setCurrency(baseCurrency);
    setShares([{ contactId: contacts[0] ? String(contacts[0].id) : "", amount: "" }]);
  }, [open, expenseCategories, contacts, baseCurrency]);

  function updateShare(index: number, patch: Partial<ShareRow>) {
    setShares((rows) =>
      rows.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
  }

  function splitEqually() {
    const total = parseFloat(totalAmount);
    const mine = parseFloat(myShare) || 0;
    const active = shares.filter((r) => r.contactId);
    if (!total || active.length === 0) return;
    const each = (total - mine) / active.length;
    setShares((rows) =>
      rows.map((row) =>
        row.contactId ? { ...row, amount: each.toFixed(2) } : row,
      ),
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const total = parseFloat(totalAmount);
    const mine = parseFloat(myShare);
    const cat = parseInt(categoryId, 10);
    if (!title.trim() || !total || Number.isNaN(mine) || !cat) return;

    const parsedShares = shares
      .filter((row) => row.contactId && row.amount)
      .map((row) => ({
        contactId: parseInt(row.contactId, 10),
        amount: parseFloat(row.amount),
      }));

    if (parsedShares.length === 0) return;

    const rates = { trm, eurToUsd };
    const { amountInBase, amountInSecondary } = getEquivalentAmounts(
      total,
      currency,
      secondaryCurrency,
      rates,
    );

    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        date,
        totalAmount: total,
        myShare: mine,
        currency,
        trm,
        amountInBase,
        amountInSecondary,
        secondaryCurrency,
        categoryId: cat,
        shares: parsedShares,
      });
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>{s.newSplit}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="split-title">{s.concept}</Label>
              <Input
                id="split-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="split-date">{s.date}</Label>
                <Input
                  id="split-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="split-category">{s.category}</Label>
                <Select value={categoryId} onValueChange={setCategoryId}>
                  <SelectTrigger id="split-category">
                    <SelectValue placeholder={c.select} />
                  </SelectTrigger>
                  <SelectContent>
                    {expenseCategories.map((cat) => (
                      <SelectItem key={cat.id} value={String(cat.id)}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="split-total">{s.totalPaid}</Label>
                <Input
                  id="split-total"
                  inputMode="decimal"
                  value={totalAmount}
                  onChange={(e) => setTotalAmount(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="split-mine">{s.myShare}</Label>
                <Input
                  id="split-mine"
                  inputMode="decimal"
                  value={myShare}
                  onChange={(e) => setMyShare(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label>{s.contacts}</Label>
                <Button type="button" variant="outline" size="sm" onClick={splitEqually}>
                  {s.splitEqual}
                </Button>
              </div>
              {shares.map((row, index) => (
                <div key={index} className="flex items-end gap-2">
                  <div className="min-w-0 flex-1 space-y-1">
                    <Label className="sr-only">{s.contact}</Label>
                    <Select
                      value={row.contactId}
                      onValueChange={(v) => updateShare(index, { contactId: v })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={s.contact} />
                      </SelectTrigger>
                      <SelectContent>
                        {contacts.map((contact) => (
                          <SelectItem key={contact.id} value={String(contact.id)}>
                            {contact.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="w-28 space-y-1">
                    <Label className="sr-only">{s.amount}</Label>
                    <Input
                      inputMode="decimal"
                      value={row.amount}
                      onChange={(e) =>
                        updateShare(index, { amount: e.target.value })
                      }
                      placeholder="0"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={c.delete}
                    disabled={shares.length === 1}
                    onClick={() =>
                      setShares((rows) => rows.filter((_, i) => i !== index))
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setShares((rows) => [...rows, { contactId: "", amount: "" }])
                }
              >
                <Plus className="mr-1 h-4 w-4" />
                {s.addShare}
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {c.cancel}
            </Button>
            <Button type="submit" disabled={saving || contacts.length === 0}>
              {saving ? c.saving : c.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
