import type { LucideIcon } from "lucide-react";
import { cn } from "@finance/lib/utils";
import { Money } from "@finance/components/common/Money";
import type { Currency } from "@finance/types/domain";

const TONE_CLASSES: Record<string, string> = {
  brand: "text-brand",
  warm: "text-warm",
  gold: "text-gold",
  danger: "text-danger-strong",
  info: "text-info",
};

interface KpiCardProps {
  label: string;
  hint?: string;
  amount: number;
  currency: Currency;
  secondary?: string;
  icon: LucideIcon;
  tone?: "brand" | "warm" | "gold" | "danger" | "info";
  onClick?: () => void;
  primary?: boolean;
}

export function KpiCard({
  label,
  hint,
  amount,
  currency,
  secondary,
  icon: Icon,
  tone = "brand",
  onClick,
  primary = false,
}: KpiCardProps) {
  return (
    <div
      className={cn(
        "pt-panel pt-kpi",
        primary && "pt-kpi-primary",
        onClick && "cursor-pointer hover:border-brand/40 transition-colors",
      )}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <span className="pt-kpi-label">{label}</span>
        </div>
        <Icon
          className={cn("h-4 w-4 shrink-0", TONE_CLASSES[tone])}
          strokeWidth={1.8}
        />
      </div>
      <Money
        amount={amount}
        currency={currency}
        variant="kpi"
        secondary={secondary}
      />
      {hint && (
        <p className="mt-3 text-xs leading-relaxed text-text-muted">{hint}</p>
      )}
    </div>
  );
}
