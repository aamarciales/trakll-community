import type { ReactNode } from "react";
import { Check, Pencil } from "lucide-react";
import { cn } from "../../lib/cn";

type BadgeVariant = "rec" | "amber" | "stop" | "mute";

const VARIANT_CLASS: Record<BadgeVariant, string> = {
  rec: "badge-rec",
  amber: "badge-amber",
  stop: "badge-stop",
  mute: "badge-mute",
};

const DOT_COLOR: Record<BadgeVariant, string> = {
  rec: "var(--rec)",
  amber: "var(--amber)",
  stop: "var(--stop)",
  mute: "var(--ink-3)",
};

type BadgeProps = {
  variant: BadgeVariant;
  children: ReactNode;
  icon?: "dot" | "check" | "edit";
};

export function Badge({ variant, children, icon }: BadgeProps) {
  const resolvedIcon =
    icon ?? (variant === "rec" ? "check" : variant === "mute" ? "edit" : "dot");

  return (
    <span className={cn("badge", VARIANT_CLASS[variant])}>
      {resolvedIcon === "check" ? (
        <Check className="h-3 w-3 shrink-0" strokeWidth={2.5} aria-hidden />
      ) : resolvedIcon === "edit" ? (
        <Pencil
          className="h-[11px] w-[11px] shrink-0"
          strokeWidth={2}
          aria-hidden
        />
      ) : (
        <span
          className="d"
          style={{ background: DOT_COLOR[variant] }}
          aria-hidden
        />
      )}
      {children}
    </span>
  );
}

export function StatusText({
  variant,
  children,
}: {
  variant: BadgeVariant;
  children: ReactNode;
}) {
  const cls =
    variant === "rec"
      ? "s-rec"
      : variant === "amber"
        ? "s-amber"
        : variant === "stop"
          ? "s-stop"
          : "s-mute";
  return <span className={cn("status", cls)}>{children}</span>;
}
