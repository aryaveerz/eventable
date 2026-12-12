export type SkeletonVariant = "line" | "rect" | "circle" | "card";

export interface SkeletonProps {
  variant?: SkeletonVariant;
  className?: string;
  lines?: number;
}

const VARIANT_CLASSES: Record<SkeletonVariant, string> = {
  line: "h-4 w-full rounded",
  rect: "h-24 w-full rounded-md",
  circle: "h-10 w-10 rounded-full",
  card: "h-32 w-full rounded-lg border border-[var(--border-default)]",
};

export function Skeleton({
  variant = "line",
  className = "",
  lines = 1,
}: SkeletonProps) {
  if (variant === "line" && lines > 1) {
    return (
      <div className="flex flex-col gap-2" aria-hidden="true">
        {Array.from({ length: lines }).map((_, idx) => (
          <div
            key={idx}
            className={[
              "animate-pulse motion-reduce:animate-none bg-[var(--bg-muted)]",
              VARIANT_CLASSES.line,
              idx === lines - 1 ? "w-3/4" : "",
              className,
            ]
              .filter(Boolean)
              .join(" ")}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={[
        "animate-pulse motion-reduce:animate-none bg-[var(--bg-muted)]",
        VARIANT_CLASSES[variant],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    />
  );
}
