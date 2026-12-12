import type { HTMLAttributes } from "react";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  subtle?: boolean;
}

export function Card({
  subtle = false,
  className = "",
  ...props
}: CardProps) {
  const bg = subtle ? "bg-[var(--bg-subtle)]" : "bg-[var(--bg-canvas)]";
  return (
    <div
      className={`rounded-lg border border-[var(--border-default)] ${bg} ${className}`.trim()}
      {...props}
    />
  );
}

export function CardHeader({
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`flex flex-col gap-1 px-5 py-4 border-b border-[var(--border-default)] ${className}`.trim()}
      {...props}
    />
  );
}

export function CardTitle({
  className = "",
  ...props
}: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={`text-base font-semibold tracking-[-0.01em] text-[var(--text-primary)] ${className}`.trim()}
      {...props}
    />
  );
}

export function CardDescription({
  className = "",
  ...props
}: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={`text-sm text-[var(--text-muted)] ${className}`.trim()}
      {...props}
    />
  );
}

export function CardContent({
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={`px-5 py-4 ${className}`.trim()} {...props} />;
}

export function CardFooter({
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`flex items-center justify-end gap-2 px-5 py-3 border-t border-[var(--border-default)] bg-[var(--bg-subtle)] rounded-b-lg ${className}`.trim()}
      {...props}
    />
  );
}
