import type { ComponentType } from "react";
import {
  Accessibility,
  Armchair,
  Building2,
  MessageSquareText,
} from "lucide-react";
import { StatusPill, type StatusValue } from "@/components/ui";

interface PreviewRow {
  pillar: string;
  zone: string;
  status: StatusValue;
  timestamp: string;
  Icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

const PREVIEW_ROWS: PreviewRow[] = [
  {
    pillar: "Venue Access",
    zone: "North Gate Ramp",
    status: "VERIFIED",
    timestamp: "09:14",
    Icon: Building2,
  },
  {
    pillar: "Communication",
    zone: "Main Auditorium",
    status: "VERIFIED",
    timestamp: "09:28",
    Icon: MessageSquareText,
  },
  {
    pillar: "Seating and Viewing",
    zone: "Section B Row 1",
    status: "FAILED",
    timestamp: "09:42",
    Icon: Armchair,
  },
  {
    pillar: "Facilities and Assistance",
    zone: "Level 1 Concourse",
    status: "PENDING",
    timestamp: "Pending",
    Icon: Accessibility,
  },
];

export function HeroPreviewTable() {
  return (
    <div
      className="overflow-hidden rounded-lg border border-[var(--border-default)] bg-white"
      aria-label="Sample Event Preview"
    >
      <div className="grid h-1.5 w-full grid-cols-4 gap-px bg-[var(--border-default)]">
        <div className="bg-[var(--status-pass-fg)]" />
        <div className="bg-[var(--status-pass-fg)]" />
        <div className="bg-[var(--status-fail-fg)]" />
        <div className="bg-[var(--border-strong)]" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] bg-[var(--bg-subtle)] px-4 py-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Sample Event Preview
          </p>
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            Annual Tech Summit
          </p>
        </div>
        <span className="font-data rounded-md border border-[var(--border-default)] bg-white px-2.5 py-1 text-xs font-medium text-[var(--text-primary)]">
          Checklist completion: 75%
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border-default)] text-xs font-medium text-[var(--text-muted)]">
              <th scope="col" className="px-4 py-2.5">
                Pillar &amp; Zone
              </th>
              <th scope="col" className="px-4 py-2.5">
                Status
              </th>
              <th scope="col" className="px-4 py-2.5 text-right">
                Checked
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-default)]">
            {PREVIEW_ROWS.map((row) => {
              const Icon = row.Icon;
              return (
                <tr key={row.pillar} className="bg-white">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Icon
                        className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
                        aria-hidden={true}
                      />
                      <div>
                        <div className="font-medium text-[var(--text-primary)]">
                          {row.pillar}
                        </div>
                        <div className="text-xs text-[var(--text-muted)]">
                          {row.zone}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusPill status={row.status} />
                  </td>
                  <td className="font-data px-4 py-3 text-right text-xs text-[var(--text-secondary)]">
                    {row.timestamp}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
