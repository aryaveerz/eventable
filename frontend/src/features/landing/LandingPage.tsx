import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  CheckCircle2,
  Navigation,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Skeleton } from "@/components/ui";
import { PublicEventCard } from "@/features/public/PublicEventCard";
import { usePublicEvents } from "@/features/public/usePublic";
import { api } from "@/lib/api";
import type { PublicEventResponse } from "@/lib/types";

const ATTENDEE_BENEFITS: ReadonlyArray<{
  title: string;
  body: string;
  icon: typeof CheckCircle2;
}> = [
  {
    title: "Confirmed facilities at a glance",
    body: "See verified wheelchair ramps, accessible seating, restrooms, and communication support before booking or traveling.",
    icon: CheckCircle2,
  },
  {
    title: "One-click Google Maps route",
    body: "Open the exact venue pin and start turn-by-turn directions directly from the event page.",
    icon: Navigation,
  },
  {
    title: "Real attendee reviews",
    body: "Read ratings from past visitors and share your own accessibility feedback after attending.",
    icon: Star,
  },
];

const ATTENDEE_STEPS: ReadonlyArray<{
  step: string;
  title: string;
  body: string;
}> = [
  {
    step: "01",
    title: "Pick your state or city",
    body: "Filter upcoming, live, and past events across major regions in seconds.",
  },
  {
    step: "02",
    title: "Check confirmed facilities & route",
    body: "Review available on-site accessibility features, terms, and launch Google Maps navigation.",
  },
  {
    step: "03",
    title: "Attend & share your review",
    body: "Sign in with your user account to rate your visit and help future attendees.",
  },
];

export function LandingPage() {
  const publicEventsQuery = usePublicEvents();
  const fallbackQuery = useQuery<PublicEventResponse[]>({
    queryKey: ["landing-public-events-fallback"],
    queryFn: async () => {
      const response = await api.get<PublicEventResponse[]>("/public/events");
      return response.data;
    },
    enabled: false,
  });

  const events = publicEventsQuery.data ?? fallbackQuery.data;
  const isLoading = publicEventsQuery.isLoading;
  const isError = publicEventsQuery.isError;
  const featuredEvents = Array.isArray(events) ? events.slice(0, 3) : [];

  return (
    <div>
      {/* SaaS Hero */}
      <section className="relative overflow-hidden border-b border-[var(--border-default)] bg-[radial-gradient(ellipse_at_top,_rgba(29,78,216,0.08),_transparent_60%)] py-16 sm:py-24">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Accessible Events Directory</span>
            </span>
            <h1 className="mt-5 text-[clamp(2.25rem,4.2vw,3.5rem)] font-bold leading-[1.08] tracking-[-0.03em] text-[#0F172A]">
              Find accessible events and check venue facilities before you go.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#334155] sm:text-lg">
              Explore upcoming and past events in your state, see confirmed
              accessibility facilities, get Google Maps directions, and share
              your feedback after attending.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/events"
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[var(--accent-hover)]"
              >
                <span>Explore Events</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/register"
                className="inline-flex min-h-[46px] items-center justify-center rounded-lg border border-[var(--border-strong)] bg-white px-6 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
              >
                Create User Account
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-xl border border-[var(--border-default)] bg-white/90 p-6 shadow-sm backdrop-blur-sm">
              <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-[#059669]" aria-hidden="true" />
                  <span className="text-sm font-semibold text-[#0F172A]">
                    What you see on every event
                  </span>
                </div>
                <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-xs font-medium text-[#065F46]">
                  Verified Live
                </span>
              </div>

              <ul className="mt-4 space-y-3 text-sm text-[#334155]">
                {[
                  "Step-free venue entrances & ramps",
                  "Wheelchair seating & companion bays",
                  "Sign language & assistive listening",
                  "Accessible restrooms & hydration stations",
                  "One-click Google Maps route to venue",
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2.5">
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-[#059669]"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Published Events */}
      <section className="py-16 lg:py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-[-0.02em] text-[var(--text-primary)] sm:text-3xl">
                Featured events
              </h2>
              <p className="mt-2 text-base text-[var(--text-secondary)]">
                Upcoming and recent events with verified accessibility details.
              </p>
            </div>
            <Link
              to="/events"
              className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-[var(--accent)] hover:text-[var(--accent-hover)]"
            >
              <span>View all events</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {isLoading ? (
            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
              <Skeleton variant="card" className="h-48" />
              <Skeleton variant="card" className="h-48" />
              <Skeleton variant="card" className="h-48" />
            </div>
          ) : !isError && featuredEvents.length > 0 ? (
            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
              {featuredEvents.map((event) => (
                <PublicEventCard key={event.id} event={event} />
              ))}
            </div>
          ) : (
            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] px-6 py-5">
              <p className="text-sm text-[var(--text-secondary)]">
                No published events are currently available to preview.
              </p>
              <Link
                to="/events"
                className="text-sm font-medium text-[var(--accent)] hover:text-[var(--accent-hover)]"
              >
                Open events directory
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* How It Works for Attendees */}
      <section
        id="how-it-works"
        className="border-t border-[var(--border-default)] bg-[var(--bg-subtle)] py-16 lg:py-20"
      >
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="text-2xl font-bold tracking-[-0.02em] text-[var(--text-primary)] sm:text-3xl">
            How it works
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {ATTENDEE_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-xl border border-[var(--border-default)] bg-white p-6"
              >
                <span className="font-data text-xs font-bold tracking-wider text-[var(--accent)]">
                  STEP {item.step}
                </span>
                <h3 className="mt-3 text-base font-semibold text-[var(--text-primary)]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Attendee Benefits */}
      <section id="benefits" className="border-t border-[var(--border-default)] py-16 lg:py-20">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="text-2xl font-bold tracking-[-0.02em] text-[var(--text-primary)] sm:text-3xl">
            Plan your visit with confidence
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {ATTENDEE_BENEFITS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-xl border border-[var(--border-default)] bg-white p-6"
                >
                  <Icon
                    className="h-5 w-5 text-[var(--accent)]"
                    aria-hidden="true"
                  />
                  <h3 className="mt-4 text-base font-semibold text-[var(--text-primary)]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {item.body}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
