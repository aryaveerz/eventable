import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  MapPin,
} from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  StatusPill,
} from "@/components/ui";
import { api } from "@/lib/api";
import { PILLAR_META, PILLAR_ORDER } from "@/lib/constants";
import { parseApiError } from "@/lib/errors";
import { formatDateRange, formatPercent } from "@/lib/formatters";
import { getUserPortalOrigin } from "@/lib/portal";
import type {
  AccessibilityStats,
  EventResponse,
  IssueSummary,
} from "@/lib/types";
import { useEventStats, usePublishEvent } from "./useEvents";

export interface EventPublishTabProps {
  event: EventResponse;
  stats?: AccessibilityStats;
  zonesCount?: number;
  issueSummary?: IssueSummary;
  onNavigateTab?: (tabId: string) => void;
}

export function EventPublishTab({
  event,
  stats: statsProp,
  zonesCount = 0,
  issueSummary: issueSummaryProp,
  onNavigateTab,
}: EventPublishTabProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [copyAnnouncement, setCopyAnnouncement] = useState("");
  const [copied, setCopied] = useState(false);

  const publishEvent = usePublishEvent(event.id);

  const { data: fetchedStats } = useEventStats(statsProp ? undefined : event.id);
  const stats = statsProp ?? fetchedStats;

  const { data: fetchedIssueSummary } = useQuery<IssueSummary>({
    queryKey: ["issue-summary", event.id],
    queryFn: async () => {
      const response = await api.get<IssueSummary>(
        `/events/${event.id}/issues/summary`
      );
      return response.data;
    },
    enabled: Boolean(event.id) && !issueSummaryProp,
  });
  const issueSummary = issueSummaryProp ?? fetchedIssueSummary;

  const totalRequirements = stats?.total_requirements ?? 0;
  const verifiedRequirements = stats?.verified_requirements ?? 0;
  const criticalOpen = issueSummary?.critical_open ?? 0;
  const overallScore = Math.max(
    0,
    Math.min(100, Math.round(stats?.accessibility_score ?? 0))
  );

  const hasBasicDetails = Boolean(
    event.title?.trim() &&
      event.location?.trim() &&
      event.start_date &&
      event.end_date
  );

  const isPublished = event.status === "PUBLISHED";
  const canPublish = event.status === "DRAFT";

  const checks = [
    {
      id: "details",
      title: "Event title, dates, and location present",
      detail: `${event.title} at ${event.location}`,
      passed: hasBasicDetails,
      badge: hasBasicDetails ? "PASS" : "WARN",
      tab: undefined as string | undefined,
    },
    {
      id: "zones",
      title: "At least 1 venue zone created",
      detail:
        zonesCount > 0
          ? `${zonesCount} zone${zonesCount === 1 ? "" : "s"} configured.`
          : "No zones added yet. Attendees see zone breakdowns once added.",
      passed: zonesCount > 0,
      badge: zonesCount > 0 ? "PASS" : "WARN",
      tab: "zones",
    },
    {
      id: "requirements",
      title: "At least 1 accessibility requirement created",
      detail:
        totalRequirements > 0
          ? `${totalRequirements} requirement${
              totalRequirements === 1 ? "" : "s"
            } defined.`
          : "No requirements added yet.",
      passed: totalRequirements > 0,
      badge: totalRequirements > 0 ? "PASS" : "WARN",
      tab: "requirements",
    },
    {
      id: "issues",
      title: "Critical open issues",
      detail:
        criticalOpen === 0
          ? "0 critical open issues."
          : `${criticalOpen} critical open issue${
              criticalOpen === 1 ? "" : "s"
            } unresolved.`,
      passed: criticalOpen === 0,
      badge: criticalOpen === 0 ? "PASS" : "WARN",
      tab: "issues",
    },
    {
      id: "verified",
      title: "Verified checklist ratio",
      detail: `${verifiedRequirements} of ${totalRequirements} requirements verified (${formatPercent(
        overallScore
      )}).`,
      passed: totalRequirements > 0 && verifiedRequirements === totalRequirements,
      badge:
        totalRequirements > 0 && verifiedRequirements === totalRequirements
          ? "PASS"
          : "INFO",
      tab: "requirements",
    },
  ];

  const handlePublish = async () => {
    try {
      await publishEvent.mutateAsync();
      setConfirmOpen(false);
      toast.success("Event published to the public directory.");
    } catch (error) {
      toast.error(parseApiError(error).message);
    }
  };

  const publicPath = `/events/${event.id}`;
  const publicFullUrl = `${getUserPortalOrigin()}${publicPath}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicFullUrl);
      setCopied(true);
      setCopyAnnouncement("Link copied");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyAnnouncement("Unable to copy link automatically");
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-7">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>Publish Readiness Checklist</CardTitle>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Review readiness checks before making this event public.
              </p>
            </div>
            <StatusPill status={event.status} size="sm" />
          </CardHeader>

          <CardContent className="space-y-4">
            <ul className="divide-y divide-[var(--border-default)]">
              {checks.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex items-start gap-2.5">
                    {item.passed ? (
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-pass-fg)]"
                        aria-hidden="true"
                      />
                    ) : (
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-warn-fg)]"
                        aria-hidden="true"
                      />
                    )}
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        {item.title}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {item.detail}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Badge
                      variant={
                        item.badge === "PASS"
                          ? "pass"
                          : item.badge === "WARN"
                          ? "warn"
                          : "info"
                      }
                      size="sm"
                    >
                      {item.badge}
                    </Badge>
                    {!item.passed && item.tab && onNavigateTab ? (
                      <button
                        type="button"
                        onClick={() => onNavigateTab(item.tab!)}
                        className="text-xs font-medium text-[var(--accent)] hover:underline"
                      >
                        Review
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-default)] pt-4">
              <p className="text-xs text-[var(--text-secondary)]">
                {isPublished
                  ? "This event is currently published and visible in the public directory."
                  : canPublish
                  ? "Publishing switches status to PUBLISHED immediately."
                  : `Events in ${event.status} status cannot be published.`}
              </p>

              <Button
                type="button"
                disabled={!canPublish}
                loading={publishEvent.isPending}
                onClick={() => setConfirmOpen(true)}
              >
                <Globe className="h-4 w-4" aria-hidden="true" />
                <span>{isPublished ? "Already Published" : "Publish Event"}</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4 lg:col-span-5">
        <Card>
          <CardHeader>
            <CardTitle>Public View Preview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">
                Attendee Directory Card Preview
              </p>
              <h3 className="mt-2 text-base font-semibold text-[var(--text-primary)]">
                {event.title}
              </h3>

              <div className="mt-2 space-y-1.5 text-xs text-[var(--text-secondary)]">
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{formatDateRange(event.start_date, event.end_date)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{event.location}</span>
                </div>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text-secondary)]">
                    Checklist completion: {formatPercent(overallScore)}
                  </span>
                  <span className="font-data text-[var(--text-muted)]">
                    {verifiedRequirements}/{totalRequirements}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                  <div
                    className="h-full rounded-full bg-[var(--accent)]"
                    style={{ width: `${overallScore}%` }}
                  />
                </div>
              </div>

              <div className="mt-4 space-y-2 border-t border-[var(--border-default)] pt-3">
                {PILLAR_ORDER.map((pillar) => {
                  const counts = stats?.completion_by_pillar?.[pillar] ?? {
                    total: 0,
                    verified: 0,
                  };
                  const pct =
                    stats?.pillar_scores?.[pillar] ??
                    (counts.total > 0
                      ? (counts.verified / counts.total) * 100
                      : 0);
                  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
                  return (
                    <div key={pillar} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--text-secondary)]">
                          {PILLAR_META[pillar].shortLabel}
                        </span>
                        <span className="font-data text-[var(--text-primary)]">
                          {formatPercent(clamped)}
                        </span>
                      </div>
                      <div className="h-1 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                        <div
                          className="h-full rounded-full bg-[var(--accent)]"
                          style={{ width: `${clamped}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {isPublished ? (
              <div className="rounded-md border border-[var(--status-pass-border)] bg-[var(--status-pass-bg)] p-3 text-sm text-[var(--status-pass-fg)]">
                <p className="font-medium">Public Event Link</p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <a
                    href={publicFullUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-data text-xs underline"
                  >
                    <span>{publicFullUrl}</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>

                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => void handleCopyLink()}
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{copied ? "Copied" : "Copy link"}</span>
                  </Button>
                </div>
                <p className="sr-only" aria-live="polite">
                  {copyAnnouncement}
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => void handlePublish()}
        title="Publish event to public directory?"
        description="Once published, attendees can view this event without signing in."
        confirmLabel="Publish Event"
        loading={publishEvent.isPending}
      >
        <ul className="list-disc space-y-1 pl-4 text-xs text-[var(--text-secondary)]">
          <li>
            Publicly visible: event title, dates, location, zones, and requirement
            verification statuses.
          </li>
          <li>
            Kept private: internal volunteer emails, assignment details, and
            internal verification notes.
          </li>
        </ul>
      </ConfirmDialog>
    </div>
  );
}
