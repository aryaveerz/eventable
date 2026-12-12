import {
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Globe,
  MapPin,
  Users,
} from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Skeleton,
} from "@/components/ui";
import { PILLAR_META, PILLAR_ORDER } from "@/lib/constants";
import { formatDateRange, formatPercent } from "@/lib/formatters";
import type { AccessibilityStats, EventResponse } from "@/lib/types";
import { useEventAssignmentsSummary, useEventStats } from "./useEvents";

export interface EventOverviewTabProps {
  event: EventResponse;
  stats?: AccessibilityStats;
  zonesCount?: number;
  onNavigateTab?: (tabId: string) => void;
}

export function EventOverviewTab({
  event,
  stats: statsProp,
  zonesCount,
  onNavigateTab,
}: EventOverviewTabProps) {
  const { data: fetchedStats, isLoading: statsLoading } = useEventStats(
    statsProp ? undefined : event.id
  );
  const stats = statsProp ?? fetchedStats;

  const { data: assignmentsSummary, isLoading: assignmentsLoading } =
    useEventAssignmentsSummary(event.id);

  const totalRequirements = stats?.total_requirements ?? 0;
  const totalZones = zonesCount ?? 0;
  const totalAssignments = assignmentsSummary?.total_assignments ?? 0;
  const showNextSteps = totalZones === 0 || totalRequirements === 0;

  const nextSteps = [
    {
      id: "zones",
      label: "1. Add venue zone",
      description: "Create a root Venue zone and any buildings, floors, or rooms.",
      done: totalZones > 0,
      tab: "zones",
      cta: "Go to Zones",
    },
    {
      id: "requirements",
      label: "2. Add 4-pillar requirements",
      description: "Define accessibility checks across Venue, Communication, Seating, and Facilities.",
      done: totalRequirements > 0,
      tab: "requirements",
      cta: "Go to Requirements",
    },
    {
      id: "assign",
      label: "3. Assign volunteers",
      description: "Assign organization volunteers to verify each requirement on site.",
      done: totalAssignments > 0,
      tab: "requirements",
      cta: "Assign Volunteers",
    },
    {
      id: "publish",
      label: "4. Publish event",
      description: "Make the event and its verified accessibility summary visible to attendees.",
      done: event.status === "PUBLISHED" || event.status === "COMPLETED",
      tab: "publish",
      cta: "Review and Publish",
    },
  ];

  return (
    <div className="space-y-6">
      {showNextSteps ? (
        <Card>
          <CardHeader>
            <CardTitle>Next Steps Checklist</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="divide-y divide-[var(--border-default)]">
              {nextSteps.map((step) => (
                <li
                  key={step.id}
                  className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3">
                    {step.done ? (
                      <CheckCircle2
                        className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-pass-fg)]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="mt-0.5 h-5 w-5 shrink-0 text-[var(--text-muted)]"
                        aria-hidden="true"
                      />
                    )}
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {step.label}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {step.description}
                      </p>
                    </div>
                  </div>
                  {onNavigateTab && !step.done ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => onNavigateTab(step.tab)}
                    >
                      {step.cta}
                    </Button>
                  ) : null}
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle>4-Pillar Readiness Breakdown</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {statsLoading && !stats ? (
                <div className="space-y-3 p-6">
                  <Skeleton variant="line" className="h-8 w-full" />
                  <Skeleton variant="line" className="h-8 w-full" />
                  <Skeleton variant="line" className="h-8 w-full" />
                  <Skeleton variant="line" className="h-8 w-full" />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)] text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                        <th className="px-5 py-3">Pillar</th>
                        <th className="px-4 py-3 text-right">Total</th>
                        <th className="px-4 py-3 text-right">Verified</th>
                        <th className="px-4 py-3 text-right">Remaining</th>
                        <th className="px-5 py-3">Readiness</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-default)]">
                      {PILLAR_ORDER.map((pillar) => {
                        const meta = PILLAR_META[pillar];
                        const counts = stats?.completion_by_pillar?.[pillar] ?? {
                          total: 0,
                          verified: 0,
                        };
                        const remaining = Math.max(0, counts.total - counts.verified);
                        const rawScore =
                          stats?.pillar_scores?.[pillar] ??
                          (counts.total > 0
                            ? (counts.verified / counts.total) * 100
                            : 0);
                        const clamped = Math.max(
                          0,
                          Math.min(100, Math.round(rawScore))
                        );

                        return (
                          <tr key={pillar}>
                            <td className="px-5 py-3.5">
                              <p className="font-medium text-[var(--text-primary)]">
                                {meta.label}
                              </p>
                              <p className="text-xs text-[var(--text-muted)]">
                                {pillar}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 text-right font-data text-[var(--text-primary)]">
                              {counts.total}
                            </td>
                            <td className="px-4 py-3.5 text-right font-data text-[var(--status-pass-fg)]">
                              {counts.verified}
                            </td>
                            <td className="px-4 py-3.5 text-right font-data text-[var(--text-secondary)]">
                              {remaining}
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-3">
                                <div
                                  role="progressbar"
                                  aria-label={`${meta.label} readiness`}
                                  aria-valuenow={clamped}
                                  aria-valuemin={0}
                                  aria-valuemax={100}
                                  className="h-2 w-24 overflow-hidden rounded-full bg-[#E2E8F0]"
                                >
                                  <div
                                    className="h-full rounded-full bg-[var(--accent)]"
                                    style={{ width: `${clamped}%` }}
                                  />
                                </div>
                                <span className="font-data text-xs font-semibold text-[var(--text-primary)]">
                                  {formatPercent(clamped)}
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>Event Metadata</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs font-medium text-[var(--text-muted)]">
                    Location
                  </p>
                  <p className="text-[var(--text-primary)]">{event.location}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Calendar
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs font-medium text-[var(--text-muted)]">
                    Schedule
                  </p>
                  <p className="text-[var(--text-primary)]">
                    {formatDateRange(event.start_date, event.end_date)}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Globe
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs font-medium text-[var(--text-muted)]">
                    Timezone
                  </p>
                  <p className="font-data text-[var(--text-primary)]">
                    {event.timezone}
                  </p>
                </div>
              </div>

              {event.description ? (
                <div className="border-t border-[var(--border-default)] pt-3">
                  <p className="text-xs font-medium text-[var(--text-muted)]">
                    Description
                  </p>
                  <p className="mt-1 whitespace-pre-line text-sm text-[var(--text-secondary)]">
                    {event.description}
                  </p>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Volunteer Assignment Summary</CardTitle>
            </CardHeader>
            <CardContent>
              {assignmentsLoading ? (
                <div className="space-y-2">
                  <Skeleton variant="line" className="h-5 w-1/2" />
                  <Skeleton variant="line" className="h-5 w-2/3" />
                </div>
              ) : assignmentsSummary ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3">
                      <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Total Assigned</span>
                      </div>
                      <p className="mt-1 font-data text-lg font-semibold text-[var(--text-primary)]">
                        {assignmentsSummary.total_assignments}
                      </p>
                    </div>
                    <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3">
                      <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Completion Rate</span>
                      </div>
                      <p className="mt-1 font-data text-lg font-semibold text-[var(--text-primary)]">
                        {formatPercent(assignmentsSummary.completion_rate)}
                      </p>
                    </div>
                  </div>

                  <dl className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-md border border-[var(--border-default)] px-2 py-2">
                      <dt className="text-[var(--text-muted)]">Assigned</dt>
                      <dd className="mt-0.5 font-data text-sm font-semibold text-[var(--text-primary)]">
                        {assignmentsSummary.assigned}
                      </dd>
                    </div>
                    <div className="rounded-md border border-[var(--border-default)] px-2 py-2">
                      <dt className="text-[var(--text-muted)]">In Progress</dt>
                      <dd className="mt-0.5 font-data text-sm font-semibold text-[var(--status-info-fg)]">
                        {assignmentsSummary.in_progress}
                      </dd>
                    </div>
                    <div className="rounded-md border border-[var(--border-default)] px-2 py-2">
                      <dt className="text-[var(--text-muted)]">Completed</dt>
                      <dd className="mt-0.5 font-data text-sm font-semibold text-[var(--status-pass-fg)]">
                        {assignmentsSummary.completed}
                      </dd>
                    </div>
                  </dl>
                </div>
              ) : (
                <p className="text-sm text-[var(--text-muted)]">
                  No assignment data available yet.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
