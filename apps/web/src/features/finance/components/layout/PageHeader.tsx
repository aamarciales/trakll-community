import type { ReactNode } from "react";
import { cn } from "@finance/lib/utils";

interface PageHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

/** Matches Trak TfTopbar spacing and typography. */
export function PageHeader({
  title,
  subtitle,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <header className={cn("shell-page-header no-print", className)}>
      <div className="shell-page-header__titles min-w-0">
        <h1>{title}</h1>
        {subtitle ? (
          <div className="shell-page-header__sub">{subtitle}</div>
        ) : null}
      </div>
      <div className="grow" />
      {actions ? (
        <div className="shell-page-header__actions">{actions}</div>
      ) : null}
    </header>
  );
}
