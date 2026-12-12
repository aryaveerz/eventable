import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ExternalLink,
  History,
  MapPin,
  Navigation,
  RotateCcw,
  Star,
} from "lucide-react";
import {
  Badge,
  Button,
  EmptyState,
  Skeleton,
  StatusPill,
  Tabs,
  type TabItem,
} from "@/components/ui";
import {
  PILLAR_META,
  PILLAR_ORDER,
  formatRequirementType,
} from "@/lib/constants";
import { parseApiError } from "@/lib/errors";
import {
  formatDateRange,
  formatDateTime,
  formatPercent,
} from "@/lib/formatters";
import type { AccessibilityPillar } from "@/lib/types";
import { PublicFeedbackForm } from "./PublicFeedbackForm";
import { PublicVolunteerApplyForm } from "@/features/volunteers/PublicVolunteerApplyForm";
import {
  getEventTimeStatus,
  usePublicEventDetail,
  usePublicEventStats,
  type EventTimeStatus,
} from "./usePublic";

type PillarFilter = "ALL" | AccessibilityPillar;

const TIME_STATUS_META: Record<
  EventTimeStatus,
  { label: string; variant: "info" | "pass" | "neutral" }
> = {
  UPCOMING: { label: "Upcoming", variant: "info" },
  ONGOING: { label: "Ongoing", variant: "pass" },
  PAST: { label: "Past Event", variant: "neutral" },
};

export function PublicEventDetailPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const [activeTab, setActiveTab] = useState("checklist");
  const [pillarFilter, setPillarFilter] = useState<PillarFilter>("ALL");

  const detailQuery = usePublicEventDetail(eventId);
  const statsQuery = usePublicEventStats(eventId);

  const event = detailQuery.data;
  const stats = statsQuery.data;

  const filteredRequirements = useMemo(() => {
    if (!event) return [];
    if (pillarFilter === "ALL") return event.requirements;
    return event.requirements.filter((req) => req.pillar === pillarFilter);
  }, [event, pillarFilter]);

  const verifiedFacilities = useMemo(() => {
    if (!event) return [];
    return event.requirements.filter((req) => req.status === "VERIFIED");
  }, [event]);

  if (detailQuery.isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-10">
        <Skeleton className="h-4 w-48" />
        <div className="mt-6 rounded-lg border border-[#E2E8F0] bg-white p-6">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="mt-3 h-8 w-2/3" />
          <Skeleton lines={2} className="mt-3" />
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </div>
        </div>
        <div className="mt-8 space-y-4">
          <Skeleton className="h-10 w-80" />
          <Skeleton variant="rect" className="h-64" />
        </div>
      </div>
    );
  }

  if (detailQuery.isError || !event) {
    const parsed = parseApiError(detailQuery.error);
    const isNotFound = parsed.status === 404 || parsed.status === 400;

    if (isNotFound) {
      return (
        <div className="mx-auto max-w-3xl px-6 py-16">
          <EmptyState
            icon={AlertCircle}
            title="This event is not published or could not be found"
            description="The event may still be in draft mode, or the link you followed may be incorrect."
            action={
              <Link
                to="/events"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#94A3B8] bg-white px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back to Published Events</span>
              </Link>
            }
          />
        </div>
      );
    }

    return (
      <div className="mx-auto max-w-3xl px-6 py-16">
        <div
          role="alert"
          className="flex flex-col items-center rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-6 py-12 text-center"
        >
          <AlertCircle
            className="h-10 w-10 text-[#B91C1C]"
            aria-hidden="true"
          />
          <h1 className="mt-4 text-lg font-semibold text-[#0F172A]">
            Unable to load event details
          </h1>
          <p className="mt-1 max-w-md text-sm text-[#475569]">
            {parsed.message}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <Button
              type="button"
              variant="secondary"
              leftIcon={<RotateCcw className="h-4 w-4" />}
              onClick={() => {
                void detailQuery.refetch();
                void statsQuery.refetch();
              }}
            >
              Try again
            </Button>
            <Link
              to="/events"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md px-4 py-2 text-sm font-medium text-[#334155] hover:bg-white"
            >
              Back to Events
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const timeStatus = getEventTimeStatus(event.start_date, event.end_date);
  const statusMeta = TIME_STATUS_META[timeStatus];
  const clampedScore = Math.max(
    0,
    Math.min(100, Math.round(event.accessibility_score))
  );
  const failedCount = stats?.failed_requirements ?? 0;
  const pendingCount = stats?.pending_requirements ?? 0;

  const checklistContent = (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PILLAR_ORDER.map((pillar) => {
          const meta = PILLAR_META[pillar];
          const detailScore = event.pillar_scores?.[pillar];
          const statsCompletion = stats?.completion_by_pillar?.[pillar];
          const scoreVal = Math.max(
            0,
            Math.min(
              100,
              Math.round(
                detailScore?.score ?? stats?.pillar_scores?.[pillar] ?? 0
              )
            )
          );
          const verified =
            detailScore?.verified_requirements ?? statsCompletion?.verified ?? 0;
          const total =
            detailScore?.total_requirements ?? statsCompletion?.total ?? 0;

          return (
            <div
              key={pillar}
              className="rounded-lg border border-[#E2E8F0] bg-white p-4"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                {meta.shortLabel}
              </p>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="font-data text-2xl font-bold text-[#0F172A]">
                  {formatPercent(scoreVal)}
                </span>
                <span className="font-data text-xs text-[#64748B]">
                  {verified}/{total} verified
                </span>
              </div>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                <div
                  className="h-full rounded-full bg-[#1D4ED8]"
                  style={{ width: `${scoreVal}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setPillarFilter("ALL")}
          aria-pressed={pillarFilter === "ALL"}
          className={[
            "min-h-[38px] cursor-pointer rounded-md border px-3 py-1.5 text-sm font-medium transition-colors",
            pillarFilter === "ALL"
              ? "border-[#1D4ED8] bg-[#1D4ED8] text-white"
              : "border-[#E2E8F0] bg-white text-[#334155] hover:border-[#94A3B8]",
          ].join(" ")}
        >
          All Pillars ({event.requirements.length})
        </button>
        {PILLAR_ORDER.map((pillar) => {
          const isSelected = pillarFilter === pillar;
          return (
            <button
              key={pillar}
              type="button"
              onClick={() => setPillarFilter(pillar)}
              aria-pressed={isSelected}
              className={[
                "min-h-[38px] cursor-pointer rounded-md border px-3 py-1.5 text-sm font-medium transition-colors",
                isSelected
                  ? "border-[#1D4ED8] bg-[#1D4ED8] text-white"
                  : "border-[#E2E8F0] bg-white text-[#334155] hover:border-[#94A3B8]",
              ].join(" ")}
            >
              {PILLAR_META[pillar].shortLabel}
            </button>
          );
        })}
      </div>

      {filteredRequirements.length === 0 ? (
        <EmptyState
          icon={AlertCircle}
          title="No checklist requirements found"
          description={
            pillarFilter === "ALL"
              ? "No public accessibility requirements have been published for this event yet."
              : `No requirements were listed under ${PILLAR_META[pillarFilter].label}.`
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[#E2E8F0] bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-[#475569]">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Requirement
                </th>
                <th scope="col" className="px-4 py-3">
                  Pillar
                </th>
                <th scope="col" className="px-4 py-3">
                  Zone
                </th>
                <th scope="col" className="px-4 py-3">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filteredRequirements.map((req, index) => (
                <tr
                  key={`${req.pillar}-${req.requirement_type}-${req.zone_name}-${index}`}
                  className="hover:bg-[#F8FAFC]"
                >
                  <td className="px-4 py-3 font-medium text-[#0F172A]">
                    {formatRequirementType(req.requirement_type)}
                  </td>
                  <td className="px-4 py-3 text-[#334155]">
                    {PILLAR_META[req.pillar].shortLabel}
                  </td>
                  <td className="px-4 py-3 text-[#334155]">{req.zone_name}</td>
                  <td className="px-4 py-3">
                    <StatusPill status={req.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  const zonesContent =
    event.zones.length === 0 ? (
      <EmptyState
        icon={MapPin}
        title="No zones listed"
        description="The organizer has not published zone details for this event yet."
      />
    ) : (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {event.zones.map((zone, idx) => (
          <div
            key={`${zone.name}-${zone.zone_type}-${idx}`}
            className="rounded-lg border border-[#E2E8F0] bg-white p-5"
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-base font-semibold text-[#0F172A]">
                {zone.name}
              </h3>
              <Badge variant="neutral" size="sm">
                {zone.zone_type}
              </Badge>
            </div>
            <p className="mt-2 text-sm text-[#475569]">
              {zone.description || "No additional zone description provided."}
            </p>
          </div>
        ))}
      </div>
    );

  const tabItems: TabItem[] = [
    {
      id: "checklist",
      label: "Accessibility Checklist",
      count: event.requirements.length,
      content: checklistContent,
    },
    {
      id: "zones",
      label: "Zones",
      count: event.zones.length,
      content: zonesContent,
    },
    ...(event.accept_reviews !== false
      ? [
          {
            id: "feedback",
            label: "Submit Feedback",
            content: (
              <PublicFeedbackForm eventId={event.id} eventTitle={event.title} />
            ),
          },
        ]
      : []),
    {
      id: "volunteer",
      label: "Apply as Volunteer",
      content: (
        <PublicVolunteerApplyForm
          eventId={event.id}
          eventTitle={event.title}
        />
      ),
    },
  ];

  const mapsDestination =
    event.latitude !== null &&
    event.latitude !== undefined &&
    event.longitude !== null &&
    event.longitude !== undefined
      ? `${event.latitude},${event.longitude}`
      : event.location;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    mapsDestination
  )}`;
  const viewMapUrl =
    event.map_url ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      mapsDestination
    )}`;

  return (
    <div className="mx-auto max-w-6xl px-6 py-8 md:py-12">
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-[#475569]">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link
              to="/events"
              className="font-medium text-[#1D4ED8] hover:underline"
            >
              Events
            </Link>
          </li>
          <li aria-hidden="true" className="text-[#94A3B8]">
            /
          </li>
          <li className="font-medium text-[#0F172A]" aria-current="page">
            {event.title}
          </li>
        </ol>
      </nav>

      <section className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
        {event.poster_url ? (
          <div className="aspect-[21/9] max-h-80 w-full overflow-hidden border-b border-[#E2E8F0] bg-[#F1F5F9]">
            <img
              src={event.poster_url}
              alt={`${event.title} poster`}
              className="h-full w-full object-cover"
            />
          </div>
        ) : null}
        <div className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Badge variant={statusMeta.variant} size="md">
            {timeStatus === "ONGOING" ? (
              <span
                className="h-2 w-2 rounded-full bg-[#047857] animate-pulse motion-reduce:animate-none"
                aria-hidden="true"
              />
            ) : null}
            <span>{statusMeta.label}</span>
          </Badge>

          {event.average_rating !== null ? (
            <div className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-sm text-[#0F172A]">
              <Star
                className="h-4 w-4 text-[#D97706]"
                fill="currentColor"
                aria-hidden="true"
              />
              <span className="font-data font-semibold">
                {event.average_rating.toFixed(1)} / 5
              </span>
              <span className="text-[#64748B]">
                ({event.total_feedback}{" "}
                {event.total_feedback === 1 ? "review" : "reviews"})
              </span>
            </div>
          ) : null}
        </div>

        <h1 className="mt-4 text-2xl font-bold tracking-[-0.025em] text-[#0F172A] md:text-3xl">
          {event.title}
        </h1>

        {event.description ? (
          <p className="mt-2 max-w-3xl text-base leading-relaxed text-[#334155]">
            {event.description}
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#475569]">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
            <span>
              {formatDateRange(event.start_date, event.end_date)} (
              {event.timezone})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
            <span>{event.location}</span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[#1D4ED8] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF]"
          >
            <Navigation className="h-4 w-4" aria-hidden="true" />
            <span>Get Location & Start Route</span>
          </a>
          <a
            href={viewMapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
          >
            <span>Open in Google Maps</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>

        {verifiedFacilities.length > 0 ? (
          <div className="mt-6 border-t border-[#E2E8F0] pt-5">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Available Accessibility Facilities
            </h2>
            <ul className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {verifiedFacilities.map((facility, idx) => (
                <li
                  key={`${facility.requirement_type}-${facility.zone_name}-${idx}`}
                  className="flex items-center gap-2.5 rounded-md border border-[#D1FAE5] bg-[#ECFDF5] px-3 py-2 text-sm text-[#065F46]"
                >
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-[#059669]"
                    aria-hidden="true"
                  />
                  <span className="font-medium">
                    {formatRequirementType(facility.requirement_type)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {event.terms_and_conditions ? (
          <div className="mt-6 border-t border-[#E2E8F0] pt-5">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Terms & Conditions
            </h2>
            <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-[#475569]">
              {event.terms_and_conditions}
            </p>
          </div>
        ) : null}

        <div className="mt-6 border-t border-[#E2E8F0] pt-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-sm font-medium text-[#334155]">
              Checklist completion:{" "}
              <span className="font-data text-base font-bold text-[#0F172A]">
                {formatPercent(clampedScore)}
              </span>
            </span>
            <span className="font-data text-xs text-[#64748B]">
              {event.verified_requirements} / {event.total_requirements}{" "}
              verified
            </span>
          </div>

          <div
            role="progressbar"
            aria-label="Overall checklist completion"
            aria-valuenow={clampedScore}
            aria-valuemin={0}
            aria-valuemax={100}
            className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]"
          >
            <div
              className="h-full rounded-full bg-[#1D4ED8] transition-[width] duration-300 motion-reduce:transition-none"
              style={{ width: `${clampedScore}%` }}
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 text-xs text-[#475569]">
            <div className="flex flex-wrap items-center gap-4">
              <span>
                Verified:{" "}
                <strong className="font-data text-[#047857]">
                  {stats?.verified_requirements ?? event.verified_requirements}
                </strong>
              </span>
              <span>
                Failed:{" "}
                <strong className="font-data text-[#B91C1C]">
                  {failedCount}
                </strong>
              </span>
              <span>
                Pending:{" "}
                <strong className="font-data text-[#0F172A]">
                  {pendingCount}
                </strong>
              </span>
            </div>
            {stats?.last_updated ? (
              <span className="font-data text-[#64748B]">
                Last updated: {formatDateTime(stats.last_updated)}
              </span>
            ) : null}
          </div>
        </div>
        </div>
      </section>

      {timeStatus === "PAST" ? (
        <div
          role="status"
          className="mt-5 flex items-start gap-3 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-sm text-[#334155]"
        >
          <History
            className="mt-0.5 h-4 w-4 shrink-0 text-[#475569]"
            aria-hidden="true"
          />
          <p>
            This event has ended. Checklist results reflect observations
            recorded during the event window.
          </p>
        </div>
      ) : null}

      {failedCount > 0 ? (
        <div
          role="alert"
          className="mt-4 flex items-start gap-3 rounded-lg border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] px-4 py-3 text-sm text-[var(--status-fail-fg)]"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <p>
            <span className="font-data font-semibold">{failedCount}</span>{" "}
            accessibility check(s) reported issues. Review the checklist below
            for specific zones and requirements.
          </p>
        </div>
      ) : null}

      <div className="mt-8">
        <Tabs
          items={tabItems}
          activeId={activeTab}
          onChange={setActiveTab}
          ariaLabel="Event accessibility details"
        />
      </div>
    </div>
  );
}
