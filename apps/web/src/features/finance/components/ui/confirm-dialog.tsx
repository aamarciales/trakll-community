import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@finance/components/ui/dialog";
import { Button } from "@finance/components/ui/button";
import { useT } from "../../../../lib/i18n";

/**
 * Styled replacement for window.confirm() — the suite bans native confirms
 * (docs/UI-GUIDELINES.md). Counterpart of Trak's <ConfirmDialog>.
 */
export function FinanceConfirmDialog({
  open,
  title,
  message,
  destructive,
  loading,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  message: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
}) {
  const c = useT().finance.common;
  const [pending, setPending] = useState(false);
  const busy = loading || pending;

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v && !busy) onClose();
      }}
    >
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold tracking-[-0.02em]">
            {title}
          </DialogTitle>
        </DialogHeader>
        <p className="text-[13.5px] text-text-muted">{message}</p>
        <DialogFooter className="gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={onClose}
          >
            {c.cancel}
          </Button>
          <Button
            type="button"
            variant={destructive ? "destructive" : "default"}
            disabled={busy}
            onClick={async () => {
              setPending(true);
              try {
                await onConfirm();
                onClose();
              } finally {
                setPending(false);
              }
            }}
          >
            {busy ? c.saving : c.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
