import { useState } from "react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@finance/components/ui/alert-dialog";
import { Button } from "@finance/components/ui/button";
import { Input } from "@finance/components/ui/input";
import { useT } from "../../../../lib/i18n";

interface CascadeDeleteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => Promise<void> | void;
  entity: "invoice" | "transaction";
  hasLinked: boolean;
}

export function CascadeDeleteDialog({
  open,
  onOpenChange,
  onConfirm,
  entity,
  hasLinked,
}: CascadeDeleteDialogProps) {
  const f = useT().finance;
  const c = f.common;
  const [confirmText, setConfirmText] = useState("");

  function handleClose(open: boolean) {
    if (!open) setConfirmText("");
    onOpenChange(open);
  }

  async function handleConfirm() {
    setConfirmText("");
    await onConfirm();
  }

  const deleteTitle =
    entity === "invoice"
      ? f.deleteDialog.deleteInvoice
      : f.deleteDialog.deleteTransaction;
  const entityLabel =
    entity === "invoice"
      ? f.deleteDialog.theInvoice
      : f.deleteDialog.theTransaction;
  const linkedLabel =
    entity === "invoice"
      ? f.deleteDialog.linkedTransaction
      : f.deleteDialog.linkedInvoice;

  if (hasLinked) {
    return (
      <AlertDialog open={open} onOpenChange={handleClose}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{f.deleteDialog.confirmTitle}</AlertDialogTitle>
          </AlertDialogHeader>
          <div className="space-y-3 text-[13px] text-text-muted">
            <p>{f.deleteDialog.willDelete}</p>
            <ul className="list-disc pl-4 space-y-0.5">
              <li>{entityLabel}</li>
              <li>{linkedLabel}</li>
              <li>{f.deleteDialog.allLineItems}</li>
            </ul>
            <p className="font-medium text-text">{c.cannotUndo}</p>
            <div className="space-y-1.5 pt-1">
              <p className="text-[12px]">{c.typeDelete}</p>
              <Input
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder={c.deleteWord}
                className="font-mono"
              />
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>{c.cancel}</AlertDialogCancel>
            <Button
              variant="destructive"
              onClick={handleConfirm}
              disabled={confirmText !== c.deleteWord}
            >
              {c.delete}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    );
  }

  return (
    <AlertDialog open={open} onOpenChange={handleClose}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{deleteTitle}</AlertDialogTitle>
        </AlertDialogHeader>
        <p className="text-[13px] text-text-muted">{c.cannotUndo}</p>
        <AlertDialogFooter>
          <AlertDialogCancel>{c.cancel}</AlertDialogCancel>
          <Button variant="destructive" onClick={handleConfirm}>
            {c.delete}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
