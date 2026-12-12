import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { api } from "@/lib/api";
import type {
  AccessibilityStats,
  FeedbackCreate,
  FeedbackResponse,
  PublicEventDetail,
  PublicEventResponse,
} from "@/lib/types";

export type EventTimeStatus = "UPCOMING" | "ONGOING" | "PAST";

export function getEventTimeStatus(
  startDateIso: string,
  endDateIso: string,
  now: Date = new Date()
): EventTimeStatus {
  const start = new Date(startDateIso).getTime();
  const end = new Date(endDateIso).getTime();
  const current = now.getTime();

  if (Number.isNaN(start) || Number.isNaN(end)) {
    return "UPCOMING";
  }

  if (current < start) {
    return "UPCOMING";
  }
  if (current <= end) {
    return "ONGOING";
  }
  return "PAST";
}

function shouldRetryPublicQuery(failureCount: number, error: unknown): boolean {
  if (import.meta.env.MODE === "test") {
    return false;
  }
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    if (status === 400 || status === 404) {
      return false;
    }
  }
  return failureCount < 2;
}

interface DemoModuleShape {
  DEMO_PUBLIC_EVENTS?: PublicEventResponse[];
  DEMO_PUBLIC_DETAILS?: Record<string, PublicEventDetail>;
  DEMO_PUBLIC_STATS?: Record<string, AccessibilityStats>;
}

const demoModules = import.meta.glob<DemoModuleShape>("/src/lib/demoEvents.ts", {
  eager: true,
});

function getDemoBundle(): DemoModuleShape | null {
  if (import.meta.env.MODE === "test") {
    return null;
  }
  const mod = Object.values(demoModules)[0];
  return mod ?? null;
}

export function usePublicEvents() {
  return useQuery<PublicEventResponse[]>({
    queryKey: ["public-events"],
    queryFn: async () => {
      const demo = getDemoBundle();
      const demoEvents = demo?.DEMO_PUBLIC_EVENTS ?? [];
      try {
        const response = await api.get<PublicEventResponse[]>("/public/events");
        const liveEvents = response.data;
        if (demoEvents.length === 0) return liveEvents;
        const liveIds = new Set(liveEvents.map((e) => e.id));
        return [...liveEvents, ...demoEvents.filter((e) => !liveIds.has(e.id))];
      } catch (err) {
        if (demoEvents.length > 0) {
          return demoEvents;
        }
        throw err;
      }
    },
    retry: shouldRetryPublicQuery,
  });
}

export function usePublicEventDetail(eventId: string | undefined) {
  return useQuery<PublicEventDetail>({
    queryKey: ["public-event", eventId],
    queryFn: async () => {
      const demo = getDemoBundle();
      const demoDetail = eventId ? demo?.DEMO_PUBLIC_DETAILS?.[eventId] : undefined;
      try {
        const response = await api.get<PublicEventDetail>(
          `/public/events/${eventId}`
        );
        return response.data;
      } catch (err) {
        if (demoDetail) return demoDetail;
        throw err;
      }
    },
    enabled: Boolean(eventId),
    retry: shouldRetryPublicQuery,
  });
}

export function usePublicEventStats(eventId: string | undefined) {
  return useQuery<AccessibilityStats>({
    queryKey: ["public-event-stats", eventId],
    queryFn: async () => {
      const demo = getDemoBundle();
      const demoStats = eventId ? demo?.DEMO_PUBLIC_STATS?.[eventId] : undefined;
      try {
        const response = await api.get<AccessibilityStats>(
          `/public/events/${eventId}/stats`
        );
        return response.data;
      } catch (err) {
        if (demoStats) return demoStats;
        throw err;
      }
    },
    enabled: Boolean(eventId),
    retry: shouldRetryPublicQuery,
  });
}

export function useSubmitFeedback(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation<FeedbackResponse, unknown, FeedbackCreate>({
    mutationFn: async (payload: FeedbackCreate) => {
      const response = await api.post<FeedbackResponse>(
        `/events/${eventId}/feedback`,
        payload
      );
      return response.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["public-event", eventId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["public-event-stats", eventId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["public-events"],
      });
    },
  });
}
