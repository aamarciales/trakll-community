import { X } from "lucide-react";
import { useT } from "../../../../lib/i18n";

interface LightboxProps {
  src: string | null;
  onClose: () => void;
}

export function Lightbox({ src, onClose }: LightboxProps) {
  const c = useT().finance.common;
  if (!src) return null;

  return (
    <div
      className="finance-lightbox-backdrop fixed inset-0 z-50 flex items-center justify-center"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute right-4 top-4 rounded-full border border-border bg-surface p-2 text-text shadow-sm transition-colors hover:bg-surface-2"
        aria-label={c.close}
      >
        <X className="h-5 w-5" />
      </button>
      <img
        src={src}
        alt={c.attachmentAlt}
        className="max-h-[90vh] max-w-[90vw] rounded-lg object-contain"
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  );
}
