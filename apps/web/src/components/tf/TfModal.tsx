import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { t } from "../../lib/i18n";

type TfModalProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
  /** When false, body does not scroll (short forms with portaled popovers). */
  scrollBody?: boolean;
};

const BODY_MODAL_CLASS = "tf-modal-open";
const modalStack: HTMLElement[] = [];
const originalInert = new Map<HTMLElement, boolean>();
let originalOverflow = "";
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function updateModalBackground() {
  const top = modalStack.at(-1);
  if (!top) {
    for (const [element, inert] of originalInert) element.inert = inert;
    originalInert.clear();
    document.body.classList.remove(BODY_MODAL_CLASS);
    document.body.style.overflow = originalOverflow;
    return;
  }
  for (const child of document.body.children) {
    if (!(child instanceof HTMLElement)) continue;
    if (!originalInert.has(child)) originalInert.set(child, child.inert);
    child.inert = child !== top;
  }
}

function focusableElements(dialog: HTMLElement): HTMLElement[] {
  return [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (element) =>
      element.tabIndex >= 0 &&
      element.getClientRects().length > 0 &&
      !element.closest("[inert]"),
  );
}

export function TfModal({
  open,
  title,
  onClose,
  children,
  footer,
  width = 520,
  scrollBody = true,
}: TfModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    if (modalStack.length === 0)
      originalOverflow = document.body.style.overflow;
    modalStack.push(dialog);
    document.body.classList.add(BODY_MODAL_CLASS);
    document.body.style.overflow = "hidden";
    updateModalBackground();
    const observer = new MutationObserver(updateModalBackground);
    observer.observe(document.body, { childList: true });
    const focusFirst = () => {
      const elements = focusableElements(dialog);
      (
        elements.find((element) => element.closest(".tf-modal-body")) ??
        elements[0] ??
        dialog
      ).focus();
    };
    const frame = requestAnimationFrame(focusFirst);
    const onKeyDown = (event: KeyboardEvent) => {
      if (modalStack.at(-1) !== dialog) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
      }
      if (event.key === "Tab") {
        const elements = focusableElements(dialog);
        const current = elements.indexOf(document.activeElement as HTMLElement);
        const next = event.shiftKey
          ? current <= 0
            ? elements.length - 1
            : current - 1
          : (current + 1) % elements.length;
        event.preventDefault();
        (elements[next] ?? dialog).focus();
      }
    };
    const onFocusIn = (event: FocusEvent) => {
      if (
        modalStack.at(-1) === dialog &&
        event.target instanceof Node &&
        !dialog.contains(event.target)
      )
        focusFirst();
    };
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("focusin", onFocusIn);
      const wasTop = modalStack.at(-1) === dialog;
      modalStack.splice(modalStack.indexOf(dialog), 1);
      updateModalBackground();
      if (wasTop && previousFocus?.isConnected) previousFocus.focus();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="tf-overlay tf-overlay-portal"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="tf-modal"
        style={{ width, maxWidth: "calc(100% - 24px)" }}
      >
        <div className="tf-modal-head">
          <h2 id={titleId}>{title}</h2>
          <div className="grow" />
          <button
            type="button"
            className="tf-x hover"
            aria-label={t.common.close}
            onClick={onClose}
          >
            <X className="h-4 w-4" strokeWidth={2} aria-hidden />
          </button>
        </div>
        <div
          className={
            scrollBody ? "tf-modal-body" : "tf-modal-body tf-modal-body-static"
          }
        >
          {children}
        </div>
        {footer ? <div className="tf-modal-foot">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
