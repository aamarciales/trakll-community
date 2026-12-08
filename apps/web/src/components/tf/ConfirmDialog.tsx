import { TfModal } from "./TfModal";
import { t } from "../../lib/i18n";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
  loading?: boolean;
  destructive?: boolean;
  /** Single-button alert (no cancel). */
  alertOnly?: boolean;
};

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = t.common.delete,
  cancelLabel = t.common.cancel,
  onConfirm,
  onClose,
  loading,
  destructive,
  alertOnly,
}: ConfirmDialogProps) {
  return (
    <TfModal
      open={open}
      title={title}
      onClose={onClose}
      width={400}
      scrollBody={false}
      footer={
        <>
          <div className="grow" />
          {alertOnly ? null : (
            <button
              type="button"
              className="btn hover"
              onClick={onClose}
              disabled={loading}
            >
              {cancelLabel}
            </button>
          )}
          <button
            type="button"
            className={
              destructive && !alertOnly
                ? "btn btn-stop hover lift"
                : "btn btn-dark hover lift"
            }
            onClick={alertOnly ? onClose : onConfirm}
            disabled={loading}
          >
            {alertOnly ? (confirmLabel ?? t.common.done) : confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-[var(--ink-2)]">{message}</p>
    </TfModal>
  );
}
