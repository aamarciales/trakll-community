import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "../lib/cn";
import { useVisualViewport } from "../lib/useVisualViewport";
import { Button } from "./ui/button";
import { t } from "../lib/i18n";

type EntitySheetProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  onSubmit: () => void;
  onDelete?: () => void;
  deleteLoading?: boolean;
  submitLabel?: string;
  children: ReactNode;
  loading?: boolean;
};

const BODY_SHEET_CLASS = "entity-sheet-open";

function lockBodyScroll() {
  const scrollbarWidth =
    window.innerWidth - document.documentElement.clientWidth;
  const prevOverflow = document.body.style.overflow;
  const prevPaddingRight = document.body.style.paddingRight;
  document.body.style.overflow = "hidden";
  if (scrollbarWidth > 0) {
    document.body.style.paddingRight = `${scrollbarWidth}px`;
  }
  return () => {
    document.body.style.overflow = prevOverflow;
    document.body.style.paddingRight = prevPaddingRight;
  };
}

export function EntitySheet({
  open,
  title,
  onClose,
  onSubmit,
  onDelete,
  deleteLoading,
  submitLabel = t.common.save,
  children,
  loading,
}: EntitySheetProps) {
  const viewport = useVisualViewport(open);

  useEffect(() => {
    if (!open) return;
    document.body.classList.add(BODY_SHEET_CLASS);
    const unlockScroll = lockBodyScroll();
    return () => {
      document.body.classList.remove(BODY_SHEET_CLASS);
      unlockScroll();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <>
      <button
        type="button"
        className="fixed inset-0 z-50 bg-lg-ink/25"
        style={{ top: viewport.top, height: viewport.height }}
        aria-label={t.common.cancel}
        onClick={onClose}
      />
      <aside
        className={cn(
          "fixed right-0 z-50 flex w-full max-w-md flex-col border-l border-lg-line bg-lg-card shadow-foco-md animate-sheet-in",
        )}
        style={{ top: viewport.top, height: viewport.height }}
        role="dialog"
        aria-modal
        aria-labelledby="entity-sheet-title"
      >
        <header className="flex shrink-0 items-center justify-between border-b border-lg-line px-4 py-4 sm:px-6">
          <h2
            id="entity-sheet-title"
            className="text-base font-semibold text-balance text-lg-ink"
          >
            {title}
          </h2>
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            {t.common.cancel}
          </Button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
          {children}
        </div>
        <footer className="flex shrink-0 gap-2 border-t border-lg-line bg-lg-card px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
          {onDelete ? (
            <Button
              type="button"
              variant="ghost"
              className="text-red-600 hover:text-red-700"
              onClick={onDelete}
              disabled={deleteLoading}
            >
              {t.common.delete}
            </Button>
          ) : null}
          <div className="flex-1" />
          <Button
            type="button"
            variant="outline"
            className="flex-1 sm:flex-none"
            onClick={onClose}
          >
            {t.common.cancel}
          </Button>
          <Button
            type="button"
            variant="primary"
            className="flex-1 sm:flex-none"
            onClick={onSubmit}
            disabled={loading}
          >
            {submitLabel}
          </Button>
        </footer>
      </aside>
    </>,
    document.body,
  );
}
