import { useId, useMemo, useState } from "react";
import { ArrowRight, Calendar, MapPin, Plus, Search } from "lucide-react";
import { Link } from "react-router-dom";
import {
  Badge,
  Button,
  EmptyState,
  Skeleton,
  StatusPill,
} from "@/components/ui";
import { parseApiError } from "@/lib/errors";
import { formatDateRange } from "@/lib/formatters";
import type { EventResponse, EventStatus } from "@/lib/types";
import { EventFormDrawer } from "./EventFormDrawer";
import { useEvents } from "./useEvents";

type StatusFilter = "ALL" | EventStatus;

const STATUS_TABS: ReadonlyArray<{ id: StatusFilter; label: string }> = [
  { id: "ALL", label: "All" },
  { id: "DRAFT", label: "DRAFT" },
  { id: "PUBLISHED", label: "PUBLISHED" },
  { id: "COMPLETED", label: "COMPLETED" },
  { id: "CANCELLED", label: "CANCELLED" },
];

interface EventCardProps {
  event: EventResponse;
}

function EventCard({ event }: EventCardProps) {
  return (
    <Link
      to={`/admin/events/${event.id}`}
      className="group relative flex flex-col rounded-lg border border-[#E2E8F0] bg-white p-5 transition-colors hover:border-[#94A3B8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
    >
      <div className="flex items-center justify-between gap-2">
        <StatusPill status={event.status} size="sm" />
        <ArrowRight
          className="h-4 w-4 text-[#64748B] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent)] motion-reduce:transition-none"
          aria-hidden="true"
        />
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

      <div className="mt-auto pt-4 text-xs text-[#64748B]">
        <span>Timezone: {event.timezone}</span>
      </div>
    </Link>
  );
}

export function EventsListPage() {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const searchInputId = useId();

  const { data: events, isLoading, isError, error, refetch } = useEvents(
    statusFilter === "ALL" ? undefined : statusFilter
  );

  const filteredEvents = useMemo(() => {
    if (!events) return [];
    const query = searchQuery.trim().toLowerCase();
    if (!query) return events;
    return events.filter(
      (event) =>
        event.title.toLowerCase().includes(query) ||
        event.location.toLowerCase().includes(query)
    );
  }, [events, searchQuery]);

  const hasActiveFilters = statusFilter !== "ALL" || searchQuery.trim() !== "";

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Events
          </h1>
          <Badge variant="neutral" size="md" className="font-data">
            {filteredEvents.length}
          </Badge>
        </div>

        <Button type="button" onClick={() => setDrawerOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Create Event</span>
        </Button>
      </div>

      <div className="flex flex-col gap-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Filter events by status"
          className="flex flex-wrap items-center gap-1.5"
        >
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(tab.id)}
                className={[
                  "min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "bg-[var(--accent)] text-white"
                    : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]",
                ].join(" ")}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:max-w-xs">
          <label htmlFor={searchInputId} className="sr-only">
            Search events by title or location
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            id={searchInputId}
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search title or location..."
            className="min-h-[40px] w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] py-1.5 pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] p-5"
            >
              <Skeleton variant="line" className="h-5 w-20" />
              <Skeleton variant="line" className="mt-4 h-6 w-3/4" />
              <Skeleton variant="line" className="mt-3 h-4 w-2/3" />
              <Skeleton variant="line" className="mt-2 h-4 w-1/2" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] p-4 text-sm text-[var(--status-fail-fg)]"
        >
          <p className="font-semibold">Unable to load events</p>
          <p className="mt-1">{parseApiError(error).message}</p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="mt-3"
            onClick={() => void refetch()}
          >
            Retry
          </Button>
        </div>
      ) : filteredEvents.length === 0 ? (
        hasActiveFilters ? (
          <EmptyState
            icon={Search}
            title="No matching events"
            description="Try clearing your search query or switching to a different status tab."
            action={
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setStatusFilter("ALL");
                  setSearchQuery("");
                }}
              >
                Reset Filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={Calendar}
            title="No events yet"
            description="Create your first draft event to start building its accessibility checklist."
            action={
              <Button type="button" onClick={() => setDrawerOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create Event</span>
              </Button>
            }
          />
        )
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredEvents.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      )}

      <EventFormDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      />
    </div>
  );
}
