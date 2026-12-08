import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useAuth } from "@clerk/react";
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
import type { SharedCommitmentCreate } from "@timeflow/shared";
import { useSettings } from "@finance/hooks/useSettings";
import { useFxRates } from "@finance/hooks/useFxRates";
import { useForex } from "@finance/hooks/useForex";
import { getEquivalentAmounts } from "@finance/lib/currency";
import type { Currency } from "@finance/types/domain";
import { useT } from "../../../../lib/i18n";

type MemberRow = { userId: string; amount: string; label: string };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  peers: { userId: string; displayName: string }[];
  onSubmit: (body: SharedCommitmentCreate) => Promise<void>;
};

export function SharedCommitmentFormDialog({
  open,
  onOpenChange,
  peers,
  onSubmit,
}: Props) {
  const t = useT();
  const s = t.finance.sharedCommitments;
  const c = t.finance.common;
  const { userId } = useAuth();
  const { trm, secondaryCurrency } = useFxRates();
  const { settings } = useSettings();
  const { eurToUsd } = useForex();
  const baseCurrency = (settings?.baseCurrency ?? "USD") as Currency;

  const selfLabel = s.selfMember;

  const roster = useMemo(() => {
    const me = userId
      ? [{ userId, displayName: selfLabel }]
      : [];
    return [...me, ...peers.filter((p) => p.userId !== userId)];
  }, [peers, userId, selfLabel]);

  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [totalAmount, setTotalAmount] = useState("");
  const [currency, setCurrency] = useState<Currency>(baseCurrency);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle("");
    setDueDate("");
    setTotalAmount("");
    setCurrency(baseCurrency);
    setMembers(
      roster.slice(0, 2).map((p) => ({
        userId: p.userId,
        label: p.displayName,
        amount: "",
      })),
    );
  }, [open, roster, baseCurrency]);

  function updateMember(index: number, patch: Partial<MemberRow>) {
    setMembers((rows) =>
      rows.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
  }

  function splitEqually() {
    const total = parseFloat(totalAmount);
    const active = members.filter((m) => m.userId);
    if (!total || active.length === 0) return;
    const each = total / active.length;
    setMembers((rows) =>
      rows.map((row) =>
        row.userId ? { ...row, amount: each.toFixed(2) } : row,
      ),
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;
    const total = parseFloat(totalAmount);
    if (!title.trim() || !total) return;

    const parsedMembers = members
      .filter((m) => m.userId && m.amount)
      .map((m) => ({
        userId: m.userId,
        shareAmount: parseFloat(m.amount),
      }));

    if (parsedMembers.length < 2) return;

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
        dueDate: dueDate || undefined,
        totalAmount: total,
        currency,
        members: parsedMembers,
        trm,
        amountInBase,
        amountInSecondary,
        secondaryCurrency,
      });
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  }

  function addMemberFromPeer(peerId: string) {
    const peer = roster.find((p) => p.userId === peerId);
    if (!peer || members.some((m) => m.userId === peerId)) return;
    setMembers((rows) => [
      ...rows,
      { userId: peer.userId, label: peer.displayName, amount: "" },
    ]);
  }

  const availablePeers = roster.filter(
    (p) => !members.some((m) => m.userId === p.userId),
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <form onSubmit={(e) => void handleSubmit(e)}>
          <DialogHeader>
            <DialogTitle>{s.newCommitment}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="sc-title">{s.commitmentTitle}</Label>
              <Input
                id="sc-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="sc-total">{s.totalAmount}</Label>
                <Input
                  id="sc-total"
                  type="number"
                  min="0"
                  step="0.01"
                  value={totalAmount}
                  onChange={(e) => setTotalAmount(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sc-due">{s.dueDate}</Label>
                <Input
                  id="sc-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>{s.members}</Label>
                <Button type="button" variant="ghost" size="sm" onClick={splitEqually}>
                  {s.splitEqual}
                </Button>
              </div>
              <ul className="space-y-2">
                {members.map((member, index) => (
                  <li key={member.userId || index} className="flex gap-2">
                    <span className="flex min-w-0 flex-1 items-center truncate text-sm">
                      {member.label}
                    </span>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      className="w-28"
                      value={member.amount}
                      onChange={(e) =>
                        updateMember(index, { amount: e.target.value })
                      }
                      required
                    />
                    {members.length > 2 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          setMembers((rows) => rows.filter((_, i) => i !== index))
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
              {availablePeers.length > 0 ? (
                <Select onValueChange={addMemberFromPeer}>
                  <SelectTrigger>
                    <SelectValue placeholder={s.addMember} />
                  </SelectTrigger>
                  <SelectContent>
                    {availablePeers.map((p) => (
                      <SelectItem key={p.userId} value={p.userId}>
                        {p.displayName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : null}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {c.cancel}
            </Button>
            <Button type="submit" disabled={saving || roster.length < 2}>
              {c.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
