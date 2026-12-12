import type { HTMLAttributes } from "react";

export type BadgeVariant =
  | "neutral"
  | "accent"
  | "pass"
  | "warn"
  | "fail"
  | "info";

export type BadgeSize = "sm" | "md";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral:
    "bg-[var(--status-neutral-bg)] text-[var(--status-neutral-fg)] border-[var(--status-neutral-border)]",
  accent:
    "bg-[var(--accent-subtle)] text-[var(--accent)] border-[#bfdbfe]",
  pass:
    "bg-[var(--status-pass-bg)] text-[var(--status-pass-fg)] border-[var(--status-pass-border)]",
  warn:
    "bg-[var(--status-warn-bg)] text-[var(--status-warn-fg)] border-[var(--status-warn-border)]",
  fail:
    "bg-[var(--status-fail-bg)] text-[var(--status-fail-fg)] border-[var(--status-fail-border)]",
  info:
    "bg-[var(--status-info-bg)] text-[var(--status-info-fg)] border-[var(--status-info-border)]",
};

const SIZE_CLASSES: Record<BadgeSize, string> = {
  sm: "px-2 py-0.5 text-xs gap-1",
  md: "px-2.5 py-1 text-xs gap-1.5",
};

export function Badge({
  variant = "neutral",
  size = "sm",
  className = "",
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-md border font-medium leading-tight tracking-[0.01em] whitespace-nowrap ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`.trim()}
      {...props}
    >
      {children}
    </span>
  );
}
