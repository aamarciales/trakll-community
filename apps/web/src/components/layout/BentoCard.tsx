import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

type BentoCardProps = {
  children: ReactNode;
  className?: string;
};

export function BentoCard({ children, className }: BentoCardProps) {
  return <div className={cn("card", className)}>{children}</div>;
}

export function BentoLabel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <p className={cn("lg-eyebrow text-[10px]", className)}>{children}</p>;
}

export function BentoValue({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "tnum text-[26px] font-extrabold tracking-[-0.02em] text-lg-ink",
        className,
      )}
    >
      {children}
    </p>
  );
}

export function BentoMeta({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p className={cn("text-xs font-semibold text-lg-ink-2", className)}>
      {children}
    </p>
  );
}
