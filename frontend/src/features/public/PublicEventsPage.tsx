import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertCircle, CalendarX2, RotateCcw, Search, X } from "lucide-react";
import { Button, EmptyState, Select, Skeleton } from "@/components/ui";
import { parseApiError } from "@/lib/errors";
import { CURATED_STATES } from "@/lib/states";
import { PublicEventCard } from "./PublicEventCard";
import {
  getEventTimeStatus,
  usePublicEvents,
  type EventTimeStatus,
} from "./usePublic";

type TimeFilter = "all" | EventTimeStatus;
type SortOption = "soonest" | "score" | "recent";

const TIME_TABS: ReadonlyArray<{ id: TimeFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "UPCOMING", label: "Upcoming" },
  { id: "ONGOING", label: "Ongoing" },
  { id: "PAST", label: "Past" },
];

const SORT_OPTIONS: ReadonlyArray<{ value: SortOption; label: string }> = [
  { value: "soonest", label: "Soonest first" },
  { value: "score", label: "Highest checklist completion" },
  { value: "recent", label: "Recently added" },
];

function parseTimeFilter(raw: string | null): TimeFilter {
  if (raw === "UPCOMING" || raw === "ONGOING" || raw === "PAST") {
    return raw;
  }
  return "all";
}

function parseSortOption(raw: string | null): SortOption {
  if (raw === "score" || raw === "recent" || raw === "soonest") {
    return raw;
  }
  return "soonest";
}

export function PublicEventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: events, isLoading, isError, error, refetch } = usePublicEvents();

  const urlQuery = searchParams.get("q") ?? "";
  const stateFilter = searchParams.get("state") ?? "";
  const statusFilter = parseTimeFilter(searchParams.get("status"));
  const sortBy = parseSortOption(searchParams.get("sort"));

  const [searchInput, setSearchInput] = useState(urlQuery);
  const [prevUrlQuery, setPrevUrlQuery] = useState(urlQuery);
  const [now] = useState(() => new Date());

  if (urlQuery !== prevUrlQuery) {
    setPrevUrlQuery(urlQuery);
    setSearchInput(urlQuery);
  }

  const updateParams = useCallback(
    (
      updates: Partial<{
        q: string;
        state: string;
        status: TimeFilter;
        sort: SortOption;
      }>
    ) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if ("q" in updates) {
            const trimmed = updates.q?.trim() ?? "";
            if (trimmed) {
              next.set("q", trimmed);
            } else {
              next.delete("q");
            }
          }
          if ("state" in updates) {
            const trimmedState = updates.state?.trim() ?? "";
            if (trimmedState) {
              next.set("state", trimmedState);
            } else {
              next.delete("state");
            }
          }
          if ("status" in updates) {
            if (updates.status && updates.status !== "all") {
              next.set("status", updates.status);
            } else {
              next.delete("status");
            }
          }
          if ("sort" in updates) {
            if (updates.sort && updates.sort !== "soonest") {
              next.set("sort", updates.sort);
            } else {
              next.delete("sort");
            }
          }
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  useEffect(() => {
    const trimmedInput = searchInput.trim();
    const trimmedUrl = urlQuery.trim();
    if (trimmedInput === trimmedUrl) {
      return;
    }
    const timer = window.setTimeout(() => {
      updateParams({ q: trimmedInput });
    }, 200);
    return () => window.clearTimeout(timer);
  }, [searchInput, urlQuery, updateParams]);

  const hasActiveFilters =
    urlQuery.trim() !== "" ||
    searchInput.trim() !== "" ||
    stateFilter.trim() !== "" ||
    statusFilter !== "all" ||
    sortBy !== "soonest";

  const stateOptions = useMemo(() => {
    const uniqueStates = new Set<string>(CURATED_STATES);
    for (const ev of events ?? []) {
      const parts = ev.location
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean);
      const candidate = parts.length > 1 ? parts[parts.length - 1] : parts[0];
      if (candidate) {
        uniqueStates.add(candidate);
      }
    }
    if (stateFilter.trim()) {
      uniqueStates.add(stateFilter.trim());
    }
    const sortedStates = Array.from(uniqueStates).sort((a, b) =>
      a.localeCompare(b)
    );
    return [
      { value: "", label: "All states" },
      ...sortedStates.map((st) => ({ value: st, label: st })),
    ];
  }, [events, stateFilter]);

  const handleClearFilters = () => {
    setSearchInput("");
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("q");
        next.delete("state");
        next.delete("status");
        next.delete("sort");
        return next;
      },
      { replace: true }
    );
  };

  const filteredEvents = useMemo(() => {
    if (!events) return [];
    const query = urlQuery.trim().toLowerCase();

    const filtered = events.filter((event) => {
      if (statusFilter !== "all") {
        const derivedStatus = getEventTimeStatus(
          event.start_date,
          event.end_date,
          now
        );
        if (derivedStatus !== statusFilter) {
          return false;
        }
      }

      if (stateFilter.trim()) {
        const normalizedState = stateFilter.trim().toLowerCase();
        if (!event.location.toLowerCase().includes(normalizedState)) {
          return false;
        }
      }

      if (query) {
        const matchesTitle = event.title.toLowerCase().includes(query);
        const matchesLocation = event.location.toLowerCase().includes(query);
        if (!matchesTitle && !matchesLocation) {
          return false;
        }
      }

      return true;
    });

    const sorted = [...filtered];
    if (sortBy === "soonest") {
      sorted.sort(
        (a, b) =>
          new Date(a.start_date).getTime() - new Date(b.start_date).getTime()
      );
    } else if (sortBy === "score") {
      sorted.sort((a, b) => b.accessibility_score - a.accessibility_score);
    } else if (sortBy === "recent") {
      sorted.reverse();
    }

    return sorted;
  }, [events, statusFilter, stateFilter, urlQuery, sortBy, now]);

  return (
    <div className="mx-auto max-w-6xl px-6 py-10 md:py-14">
      <header className="border-b border-[#E2E8F0] pb-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
          Public Accessibility Directory
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-[-0.025em] text-[#0F172A] md:text-4xl">
          Published Events
        </h1>
        <p className="mt-2 max-w-2xl text-base text-[#334155]">
          Review verified checklist completion, venue zones, and accessibility
          requirement status before attending.
        </p>
      </header>

      <section
        aria-label="Filter and sort events"
        className="mt-6 flex flex-col gap-4 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4"
      >
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="flex-1">
            <label
              htmlFor="event-search"
              className="mb-1.5 block text-sm font-medium text-[#0F172A]"
            >
              Search by event title or location
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                aria-hidden="true"
              />
              <input
                id="event-search"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search events, venues, or cities..."
                className="min-h-[44px] w-full rounded-md border border-[#94A3B8] bg-white py-2 pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-[#64748B]"
              />
            </div>
          </div>

          <div className="w-full md:w-52">
            <Select
              id="event-state"
              label="State / Region"
              value={stateFilter}
              onChange={(e) => updateParams({ state: e.target.value })}
              options={stateOptions}
            />
          </div>

          <div className="w-full md:w-64">
            <Select
              id="event-sort"
              label="Sort by"
              value={sortBy}
              onChange={(e) =>
                updateParams({ sort: parseSortOption(e.target.value) })
              }
              options={SORT_OPTIONS}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-1" aria-label="Quick select state">
          <span className="mr-1 text-xs font-medium text-[#475569]">States:</span>
          <button
            type="button"
            onClick={() => updateParams({ state: "" })}
            className={[
              "cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              stateFilter === ""
                ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                : "border-[#E2E8F0] bg-white text-[#334155] hover:border-[#94A3B8]",
            ].join(" ")}
          >
            All states
          </button>
          {CURATED_STATES.map((st) => {
            const active = stateFilter.toLowerCase() === st.toLowerCase();
            return (
              <button
                key={st}
                type="button"
                onClick={() => updateParams({ state: active ? "" : st })}
                className={[
                  "cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  active
                    ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                    : "border-[#E2E8F0] bg-white text-[#334155] hover:border-[#94A3B8]",
                ].join(" ")}
              >
                {st}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div
            role="tablist"
            aria-label="Filter by event time status"
            className="flex flex-wrap gap-1.5"
          >
            {TIME_TABS.map((tab) => {
              const isSelected = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => updateParams({ status: tab.id })}
                  className={[
                    "min-h-[40px] cursor-pointer rounded-md border px-3.5 py-1.5 text-sm font-medium transition-colors",
                    isSelected
                      ? "border-[#1D4ED8] bg-[#1D4ED8] text-white"
                      : "border-[#E2E8F0] bg-white text-[#334155] hover:border-[#94A3B8] hover:text-[#0F172A]",
                  ].join(" ")}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {hasActiveFilters ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              leftIcon={<X className="h-4 w-4" />}
              onClick={handleClearFilters}
            >
              Clear filters
            </Button>
          ) : null}
        </div>
      </section>

      <div className="mt-8">
        {isLoading ? (
          <div
            aria-label="Loading published events"
            className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
          >
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="flex flex-col gap-3 rounded-lg border border-[#E2E8F0] bg-white p-5"
              >
                <Skeleton className="h-5 w-20" />
                <Skeleton className="h-6 w-4/5" />
                <Skeleton lines={2} />
                <div className="mt-4 pt-2">
                  <Skeleton className="h-3 w-1/2" />
                  <Skeleton className="mt-2 h-1.5 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          <div
            role="alert"
            className="flex flex-col items-center justify-center rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-6 py-12 text-center"
          >
            <AlertCircle
              className="h-10 w-10 text-[#B91C1C]"
              aria-hidden="true"
            />
            <h2 className="mt-4 text-base font-semibold text-[#0F172A]">
              Unable to load published events
            </h2>
            <p className="mt-1 max-w-md text-sm text-[#475569]">
              {parseApiError(error).message}
            </p>
            <div className="mt-5">
              <Button
                type="button"
                variant="secondary"
                leftIcon={<RotateCcw className="h-4 w-4" />}
                onClick={() => void refetch()}
              >
                Try again
              </Button>
            </div>
          </div>
        ) : !events || events.length === 0 ? (
          <EmptyState
            icon={CalendarX2}
            title="No published events yet"
            description="Organizers have not published any public accessibility reports yet. Check back soon."
          />
        ) : filteredEvents.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No matching events found"
            description="Try adjusting your search terms or switching the time-status filter."
            action={
              <Button
                type="button"
                variant="secondary"
                onClick={handleClearFilters}
              >
                Clear filters
              </Button>
            }
          />
        ) : (
          <>
            <p className="mb-4 text-sm text-[#64748B]">
              Showing{" "}
              <span className="font-data font-medium text-[#0F172A]">
                {filteredEvents.length}
              </span>{" "}
              {filteredEvents.length === 1 ? "event" : "events"}
            </p>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredEvents.map((event) => (
                <PublicEventCard key={event.id} event={event} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
