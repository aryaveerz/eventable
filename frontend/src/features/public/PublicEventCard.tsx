import { Calendar, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui";
import { formatDateRange, formatPercent } from "@/lib/formatters";
import type { PublicEventResponse } from "@/lib/types";
import { getEventTimeStatus, type EventTimeStatus } from "./usePublic";

export interface PublicEventCardProps {
  event: PublicEventResponse;
}

const TIME_STATUS_META: Record<
  EventTimeStatus,
  { label: string; variant: "info" | "pass" | "neutral" }
> = {
  UPCOMING: { label: "Upcoming", variant: "info" },
  ONGOING: { label: "Ongoing", variant: "pass" },
  PAST: { label: "Past", variant: "neutral" },
};

export function PublicEventCard({ event }: PublicEventCardProps) {
  const timeStatus = getEventTimeStatus(event.start_date, event.end_date);
  const statusMeta = TIME_STATUS_META[timeStatus];
  const clampedScore = Math.max(
    0,
    Math.min(100, Math.round(event.accessibility_score))
  );

  return (
    <Link
      to={`/events/${event.id}`}
      className="group relative flex flex-col overflow-hidden rounded-lg border border-[#E2E8F0] bg-white transition-colors hover:border-[#94A3B8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
    >
      {event.poster_url ? (
        <div className="aspect-[16/9] w-full overflow-hidden border-b border-[#E2E8F0] bg-[#F1F5F9]">
          <img
            src={event.poster_url}
            alt={`${event.title} poster`}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            loading="lazy"
          />
        </div>
      ) : null}
      <div className="flex flex-1 flex-col p-5">
      <div className="flex items-center justify-between gap-2">
        <Badge variant={statusMeta.variant} size="sm">
          {timeStatus === "ONGOING" ? (
            <span
              className="h-2 w-2 rounded-full bg-[#047857] animate-pulse motion-reduce:animate-none"
              aria-hidden="true"
            />
          ) : null}
          <span>{statusMeta.label}</span>
        </Badge>
      </div>

      <h2 className="mt-3 line-clamp-2 text-[18px] font-semibold leading-snug tracking-[-0.01em] text-[#0F172A] group-hover:text-[var(--accent)]">
        {event.title}
      </h2>

      <div className="mt-3 flex flex-col gap-2 text-sm text-[#475569]">
        <div className="flex items-start gap-2">
          <Calendar
            className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B]"
            aria-hidden="true"
          />
          <span>{formatDateRange(event.start_date, event.end_date)}</span>
        </div>
        <div className="flex items-start gap-2">
          <MapPin
            className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B]"
            aria-hidden="true"
          />
          <span className="line-clamp-1">{event.location}</span>
        </div>
      </div>

      <div className="mt-auto pt-5">
        <div className="flex items-baseline justify-between gap-2 text-xs">
          <span className="font-medium text-[#334155]">
            Checklist completion:{" "}
            <span className="font-data font-semibold text-[#0F172A]">
              {formatPercent(clampedScore)}
            </span>
          </span>
          <span className="font-data text-[#64748B]">
            ({event.verified_requirements}/{event.total_requirements} verified)
          </span>
        </div>

        <div
          role="progressbar"
          aria-label={`Checklist completion for ${event.title}`}
          aria-valuenow={clampedScore}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]"
        >
          <div
            className="h-full rounded-full bg-[#1D4ED8] transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${clampedScore}%` }}
          />
        </div>
      </div>
      </div>
    </Link>
  );
}
