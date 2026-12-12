import { useCallback, useMemo, useState } from "react";
import {
  AlertCircle,
  Calendar,
  ChevronRight,
  ExternalLink,
  Globe,
  MapPin,
  Pencil,
  Trash2,
} from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  Button,
  ConfirmDialog,
  Skeleton,
  StatusPill,
  Tabs,
  type TabItem,
} from "@/components/ui";
import { FeedbackAnalyticsTab } from "@/features/analytics/FeedbackAnalyticsTab";
import { IssuesTab } from "@/features/issues/IssuesTab";
import { useIssueSummary } from "@/features/issues/useIssues";
import { RequirementsTab } from "@/features/requirements/RequirementsTab";
import { EventVolunteerApplicationsTab } from "@/features/volunteers/EventVolunteerApplicationsTab";
import { EventVolunteerMessagesPanel } from "@/features/volunteers/EventVolunteerMessagesPanel";
import { ZonesTab } from "@/features/zones/ZonesTab";
import { useZoneTree } from "@/features/zones/useZones";
import { parseApiError } from "@/lib/errors";
import { formatDateRange, formatPercent } from "@/lib/formatters";
import { getUserPortalOrigin } from "@/lib/portal";
import { EventFormDrawer } from "./EventFormDrawer";
import { EventOverviewTab } from "./EventOverviewTab";
import { EventPublishTab } from "./EventPublishTab";
import { useDeleteEvent, useEvent, useEventStats } from "./useEvents";

type EventDetailTabId =
  | "overview"
  | "zones"
  | "requirements"
  | "issues"
  | "feedback"
  | "volunteers"
  | "instructions"
  | "publish";

const VALID_TABS: ReadonlyArray<EventDetailTabId> = [
  "overview",
  "zones",
  "requirements",
  "issues",
  "feedback",
  "volunteers",
  "instructions",
  "publish",
];

function isEventDetailTabId(value: string | null): value is EventDetailTabId {
  return value !== null && VALID_TABS.includes(value as EventDetailTabId);
}

export function EventDetailPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const eventQuery = useEvent(eventId);
  const statsQuery = useEventStats(eventId);
  const zoneTreeQuery = useZoneTree(eventId);
  const issueSummaryQuery = useIssueSummary(eventId ?? "");
  const deleteEvent = useDeleteEvent();

  const rawTab = searchParams.get("tab");
  const activeTab: EventDetailTabId = isEventDetailTabId(rawTab)
    ? rawTab
    : "overview";

  const handleTabChange = useCallback(
    (nextTabId: string) => {
      const validatedTab: EventDetailTabId = isEventDetailTabId(nextTabId)
        ? nextTabId
        : "overview";
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set("tab", validatedTab);
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const handleDelete = async () => {
    if (!eventId) return;
    try {
      await deleteEvent.mutateAsync(eventId);
      toast.success("Event deleted.");
      setDeleteConfirmOpen(false);
      navigate("/admin/events", { replace: true });
    } catch (error: unknown) {
      toast.error(parseApiError(error).message);
    }
  };

  const event = eventQuery.data;
  const stats = statsQuery.data;
  const zoneTree = zoneTreeQuery.data;
  const issueSummary = issueSummaryQuery.data;

  const tabs: TabItem[] = useMemo(() => {
    if (!event) return [];
    return [
      {
        id: "overview",
        label: "Overview",
        content: (
          <EventOverviewTab
            event={event}
            stats={stats}
            zonesCount={zoneTree?.total_zones}
            onNavigateTab={handleTabChange}
          />
        ),
      },
      {
        id: "zones",
        label: "Zones",
        count: zoneTree?.total_zones,
        content: <ZonesTab eventId={event.id} />,
      },
      {
        id: "requirements",
        label: "Requirements",
        count: stats?.total_requirements,
        content: <RequirementsTab eventId={event.id} />,
      },
      {
        id: "issues",
        label: "Issues",
        count: issueSummary?.open,
        content: <IssuesTab eventId={event.id} />,
      },
      {
        id: "feedback",
        label: "Feedback",
        content: <FeedbackAnalyticsTab eventId={event.id} />,
      },
      {
        id: "volunteers",
        label: "Volunteer Form",
        content: (
          <EventVolunteerApplicationsTab
            eventId={event.id}
            eventTitle={event.title}
          />
        ),
      },
      {
        id: "instructions",
        label: "Live Instructions",
        content: <EventVolunteerMessagesPanel eventId={event.id} />,
      },
      {
        id: "publish",
        label: "Publish",
        content: (
          <EventPublishTab
            event={event}
            stats={stats}
            zonesCount={zoneTree?.total_zones}
            issueSummary={issueSummary}
            onNavigateTab={handleTabChange}
          />
        ),
      },
    ];
  }, [event, stats, zoneTree?.total_zones, issueSummary, handleTabChange]);

  if (eventQuery.isLoading) {
    return (
      <div className="space-y-6" aria-busy="true">
        <Skeleton variant="line" className="h-5 w-48" />
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <Skeleton variant="line" className="h-8 w-72" />
            <Skeleton variant="line" className="h-4 w-96" />
          </div>
          <div className="flex gap-2">
            <Skeleton variant="rect" className="h-9 w-20" />
            <Skeleton variant="rect" className="h-9 w-24" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton variant="card" className="h-24" />
          <Skeleton variant="card" className="h-24" />
          <Skeleton variant="card" className="h-24" />
          <Skeleton variant="card" className="h-24" />
        </div>
        <Skeleton variant="card" className="h-64" />
      </div>
    );
  }

  if (eventQuery.isError || !event) {
    return (
      <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-6">
        <div className="flex items-start gap-3">
          <AlertCircle
            className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]"
            aria-hidden="true"
          />
          <div className="space-y-3">
            <div>
              <h1 className="text-lg font-semibold text-[#991B1B]">
                Unable to load event
              </h1>
              <p className="mt-1 text-sm text-[#7F1D1D]">
                {eventQuery.isError
                  ? parseApiError(eventQuery.error).message
                  : "This event could not be found."}
              </p>
            </div>
            <Link
              to="/admin/events"
              className="inline-flex items-center justify-center rounded-md border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              Back to Events
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm">
        <Link
          to="/admin/events"
          className="font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          Events
        </Link>
        <ChevronRight
          className="h-4 w-4 text-[var(--text-muted)]"
          aria-hidden="true"
        />
        <span
          aria-current="page"
          className="truncate font-medium text-[var(--text-primary)]"
        >
          {event.title}
        </span>
      </nav>

      <header className="flex flex-col gap-4 border-b border-[#E2E8F0] pb-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
              {event.title}
            </h1>
            <StatusPill status={event.status} />
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
              {formatDateRange(event.start_date, event.end_date)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
              {event.location}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setEditDrawerOpen(true)}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Edit
          </Button>

          <Button
            type="button"
            variant={event.status === "DRAFT" ? "primary" : "secondary"}
            size="sm"
            onClick={() => handleTabChange("publish")}
          >
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            Publish
          </Button>

          <a
            href={`${getUserPortalOrigin()}/events/${event.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Public Link
          </a>

          <Button
            type="button"
            variant="danger"
            size="sm"
            onClick={() => setDeleteConfirmOpen(true)}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Delete
          </Button>
        </div>
      </header>

      <section
        aria-label="Event key performance indicators"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Accessibility Score
          </p>
          <p className="font-data mt-2 text-2xl font-semibold text-[var(--text-primary)]">
            {statsQuery.isLoading
              ? "..."
              : formatPercent(stats?.accessibility_score ?? 0)}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {stats
              ? `${stats.verified_requirements} of ${stats.total_requirements} verified`
              : "Verification readiness"}
          </p>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Requirements
          </p>
          <p className="font-data mt-2 text-2xl font-semibold text-[var(--text-primary)]">
            {statsQuery.isLoading ? "..." : (stats?.total_requirements ?? 0)}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {stats
              ? `${stats.pending_requirements} pending, ${stats.failed_requirements} failed`
              : "4-pillar checklist items"}
          </p>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Zones
          </p>
          <p className="font-data mt-2 text-2xl font-semibold text-[var(--text-primary)]">
            {zoneTreeQuery.isLoading ? "..." : (zoneTree?.total_zones ?? 0)}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Venue hierarchy nodes
          </p>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Open Issues
          </p>
          <p className="font-data mt-2 text-2xl font-semibold text-[var(--text-primary)]">
            {issueSummaryQuery.isLoading ? "..." : (issueSummary?.open ?? 0)}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {issueSummary
              ? `${issueSummary.critical_open} critical open`
              : "Flagged during checks"}
          </p>
        </div>
      </section>

      <Tabs
        items={tabs}
        activeId={activeTab}
        onChange={handleTabChange}
        ariaLabel="Event management sections"
      />

      <EventFormDrawer
        open={editDrawerOpen}
        onClose={() => setEditDrawerOpen(false)}
        event={event}
      />

      <ConfirmDialog
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={() => void handleDelete()}
        title="Delete Event"
        description={`Are you sure you want to delete "${event.title}"? This will permanently remove all zones, requirements, assignments, and issues for this event.`}
        confirmLabel="Delete Event"
        variant="danger"
        loading={deleteEvent.isPending}
      />
    </div>
  );
}
