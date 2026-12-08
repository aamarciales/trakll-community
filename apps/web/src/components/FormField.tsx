import type { ReactNode } from "react";
import { cn } from "../lib/cn";
import { t } from "../lib/i18n";

type FormFieldProps = {
  label: string;
  optional?: boolean;
  error?: string;
  children: ReactNode;
};

export function FormField({
  label,
  optional,
  error,
  children,
}: FormFieldProps) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm text-lg-ink-2">
        {label}
        {optional ? ` ${t.common.optional}` : null}
      </span>
      {children}
      <span
        className={cn(
          "block min-h-5 text-xs text-lg-stop",
          !error && "invisible",
        )}
      >
        {error ?? "\u00a0"}
      </span>
    </label>
  );
}

export const inputClass =
  "w-full rounded-btn border border-lg-line bg-lg-card px-3 py-2 text-sm text-lg-ink outline-none focus-visible:ring-2 focus-visible:ring-lg-rec";
