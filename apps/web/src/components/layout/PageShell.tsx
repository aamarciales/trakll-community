import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

type PageShellProps = {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
};

export function PageShell({
  title,
  action,
  children,
  className,
}: PageShellProps) {
  return (
    <div className={cn("mx-auto w-full max-w-[720px] space-y-6", className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-base font-normal text-balance text-lg-ink">
          {title}
        </h1>
        {action}
      </div>
      {children}
    </div>
  );
}

export const listRowClass = "border-b border-lg-line py-3 last:border-b-0";

export const listCardClass = "card px-4";
