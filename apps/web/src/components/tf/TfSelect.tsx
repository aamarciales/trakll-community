import type { ReactNode, SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "../../lib/cn";

type TfSelectProps = Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  "className"
> & {
  displayValue?: ReactNode;
  className?: string;
};

/** Native select styled as `.input` with a spaced chevron (no browser chrome). */
export function TfSelect({
  displayValue,
  className,
  children,
  ...props
}: TfSelectProps) {
  return (
    <div
      className={cn(
        "input relative flex cursor-pointer items-center gap-2 !pr-5",
        className,
      )}
    >
      <select
        {...props}
        className="absolute inset-0 z-[1] cursor-pointer opacity-0"
      >
        {children}
      </select>
      <span className="min-w-0 flex-1 truncate">{displayValue}</span>
      <ChevronDown
        className="pointer-events-none h-4 w-4 shrink-0 text-[var(--ink-3)]"
        aria-hidden
      />
    </div>
  );
}
