import { Link, useLocation, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import type { EventResponse, EventWithStats } from "@/lib/types";

interface Crumb {
  label: string;
  to?: string;
}

export function Breadcrumbs() {
  const location = useLocation();
  const { eventId } = useParams<{ eventId?: string }>();
  const queryClient = useQueryClient();

  const crumbs: Crumb[] = [];
  const path = location.pathname;

  if (path.startsWith("/admin/events")) {
    if (eventId) {
      crumbs.push({ label: "Events", to: "/admin/events" });

      const cachedDetail =
        queryClient.getQueryData<EventResponse | EventWithStats>(["events", eventId]) ??
        queryClient.getQueryData<EventResponse | EventWithStats>(["event", eventId]);

      const listCache = queryClient.getQueryData<EventWithStats[]>(["events"]);
      const fromList = Array.isArray(listCache)
        ? listCache.find((item) => item.id === eventId)
        : undefined;

      const eventTitle = cachedDetail?.title ?? fromList?.title ?? "Event Details";
      crumbs.push({ label: eventTitle });
    } else {
      crumbs.push({ label: "Events" });
    }
  } else if (path.startsWith("/volunteer/tasks")) {
    crumbs.push({ label: "My Tasks" });
  } else if (path.startsWith("/events")) {
    crumbs.push({ label: "Public Events" });
  } else {
    crumbs.push({ label: "Workspace" });
  }

  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex items-center gap-1.5 text-sm">
        {crumbs.map((crumb, index) => {
          const isLast = index === crumbs.length - 1;
          return (
            <li key={`${crumb.label}-${index}`} className="flex min-w-0 items-center gap-1.5">
              {index > 0 ? (
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
              ) : null}
              {crumb.to && !isLast ? (
                <Link
                  to={crumb.to}
                  className="truncate font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
                >
                  {crumb.label}
                </Link>
              ) : (
                <span
                  aria-current={isLast ? "page" : undefined}
                  className="truncate font-semibold text-[var(--text-primary)]"
                >
                  {crumb.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
