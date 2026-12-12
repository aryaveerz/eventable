import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type {
  AccessibilityStats,
  AssignmentSummary,
  EventCreate,
  EventResponse,
  EventStatus,
  EventUpdate,
} from "@/lib/types";

export function useEvents(status?: EventStatus) {
  return useQuery<EventResponse[]>({
    queryKey: ["events", status ?? "ALL"],
    queryFn: async () => {
      const response = await api.get<EventResponse[]>("/events/", {
        params: status ? { status } : undefined,
      });
      return response.data;
    },
  });
}

export function useEvent(eventId: string | undefined) {
  return useQuery<EventResponse>({
    queryKey: ["event", eventId],
    queryFn: async () => {
      const response = await api.get<EventResponse>(`/events/${eventId}`);
      return response.data;
    },
    enabled: Boolean(eventId),
  });
}

export function useEventStats(eventId: string | undefined) {
  return useQuery<AccessibilityStats>({
    queryKey: ["event-stats", eventId],
    queryFn: async () => {
      const response = await api.get<AccessibilityStats>(
        `/events/${eventId}/stats`
      );
      return response.data;
    },
    enabled: Boolean(eventId),
  });
}

export function useEventAssignmentsSummary(eventId: string | undefined) {
  return useQuery<AssignmentSummary>({
    queryKey: ["assignments-summary", eventId],
    queryFn: async () => {
      const response = await api.get<AssignmentSummary>(
        `/events/${eventId}/assignments/summary`
      );
      return response.data;
    },
    enabled: Boolean(eventId),
  });
}

export function useCreateEvent() {
  const queryClient = useQueryClient();

  return useMutation<EventResponse, unknown, EventCreate>({
    mutationFn: async (payload: EventCreate) => {
      const response = await api.post<EventResponse>("/events/", payload);
      return response.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["events"] });
    },
  });
}

export function useUpdateEvent(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation<EventResponse, unknown, EventUpdate>({
    mutationFn: async (payload: EventUpdate) => {
      const response = await api.put<EventResponse>(
        `/events/${eventId}`,
        payload
      );
      return response.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["events"] });
      void queryClient.invalidateQueries({ queryKey: ["event", eventId] });
      void queryClient.invalidateQueries({ queryKey: ["event-stats", eventId] });
      void queryClient.invalidateQueries({ queryKey: ["public-events"] });
      void queryClient.invalidateQueries({ queryKey: ["public-event", eventId] });
    },
  });
}

export function usePublishEvent(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation<EventResponse, unknown, void>({
    mutationFn: async () => {
      const response = await api.post<EventResponse>(
        `/events/${eventId}/publish`
      );
      return response.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["events"] });
      void queryClient.invalidateQueries({ queryKey: ["event", eventId] });
      void queryClient.invalidateQueries({ queryKey: ["public-events"] });
      void queryClient.invalidateQueries({ queryKey: ["public-event", eventId] });
    },
  });
}

export function useDeleteEvent() {
  const queryClient = useQueryClient();

  return useMutation<void, unknown, string>({
    mutationFn: async (eventId: string) => {
      await api.delete(`/events/${eventId}`);
    },
    onSuccess: (_data, eventId) => {
      void queryClient.invalidateQueries({ queryKey: ["events"] });
      void queryClient.invalidateQueries({ queryKey: ["event", eventId] });
      void queryClient.invalidateQueries({ queryKey: ["public-events"] });
      void queryClient.invalidateQueries({ queryKey: ["public-event", eventId] });
    },
  });
}
