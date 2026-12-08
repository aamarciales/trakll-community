import { useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@finance/components/ui/dialog";
import { Button } from "@finance/components/ui/button";
import { Label } from "@finance/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@finance/components/ui/select";
import { useQuery } from "@tanstack/react-query";
import type { SharedCommitmentContribute } from "@timeflow/shared";
import { useApi } from "@finance/lib/api";
import { useAuthReady } from "@finance/hooks/useAuthReady";
import type { Category } from "@finance/types/domain";
import { financeKeys } from "@finance/lib/query-keys";
import { useT } from "../../../../lib/i18n";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  commitmentTitle: string;
  onSubmit: (body: SharedCommitmentContribute) => Promise<void>;
};

export function ContributeCommitmentDialog({
  open,
  onOpenChange,
  commitmentTitle,
  onSubmit,
}: Props) {
  const t = useT();
  const s = t.finance.sharedCommitments;
  const c = t.finance.common;
  const api = useApi();
  const authReady = useAuthReady();

  const { data: categories = [] } = useQuery({
    queryKey: financeKeys.categories,
    queryFn: () => api.get<Category[]>("/categories"),
    enabled: authReady,
  });

  const expenseCategories = useMemo(
    () => categories.filter((cat) => cat.type === "expense"),
    [categories],
  );

  const [categoryId, setCategoryId] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCategoryId(
      expenseCategories[0] ? String(expenseCategories[0].id) : "",
    );
  }, [open, expenseCategories]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cat = parseInt(categoryId, 10);
    if (!cat) return;
    setBusy(true);
    try {
      await onSubmit({ categoryId: cat });
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={(e) => void handleSubmit(e)}>
          <DialogHeader>
            <DialogTitle>{s.contributeTitle}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-text-muted">{commitmentTitle}</p>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>{s.category}</Label>
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger>
                  <SelectValue />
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
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {c.cancel}
            </Button>
            <Button type="submit" disabled={busy || !categoryId}>
              {s.contribute}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
