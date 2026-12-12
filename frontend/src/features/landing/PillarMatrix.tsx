import type { ComponentType } from "react";
import {
  Accessibility,
  Armchair,
  Building2,
  DoorOpen,
  MessageSquareText,
} from "lucide-react";
import {
  PILLAR_META,
  PILLAR_ORDER,
  REQUIREMENT_TYPES_BY_PILLAR,
  formatRequirementType,
} from "@/lib/constants";

const PILLAR_ICONS: Record<
  string,
  ComponentType<{ className?: string; "aria-hidden"?: boolean }>
> = {
  Building2,
  DoorOpen,
  MessageSquareText,
  Armchair,
  Accessibility,
};

export function PillarMatrix() {
  return (
    <section
      id="pillars"
      className="defer-section border-t border-[var(--border-default)] py-20 lg:py-24"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-[-0.02em] text-[var(--text-primary)] sm:text-3xl">
            Built around four core accessibility pillars.
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            Every requirement in EventAble belongs to one of four structured
            pillars, mapped directly to physical venue zones.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 overflow-hidden rounded-lg border border-[var(--border-default)] bg-white md:grid-cols-2">
          {PILLAR_ORDER.map((pillar, index) => {
            const meta = PILLAR_META[pillar];
            const requirements = REQUIREMENT_TYPES_BY_PILLAR[pillar];
            const Icon = PILLAR_ICONS[meta.iconName] ?? Building2;
            const borderClasses = [
              index >= 2 ? "md:border-t md:border-[var(--border-default)]" : "",
              index % 2 === 1 ? "md:border-l md:border-[var(--border-default)]" : "",
              index > 0 ? "border-t border-[var(--border-default)] md:border-t-0" : "",
            ]
              .filter(Boolean)
              .join(" ");

            return (
              <div key={pillar} className={`p-6 sm:p-8 ${borderClasses}`}>
                <div className="flex items-start gap-3">
                  <div className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--accent)]">
                    <Icon className="h-4 w-4" aria-hidden={true} />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                      {meta.label}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {meta.description}
                    </p>
                  </div>
                </div>

                <ul className="mt-5 flex flex-wrap gap-2">
                  {requirements.map((reqType) => (
                    <li
                      key={reqType}
                      className="rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]"
                    >
                      {formatRequirementType(reqType)}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
