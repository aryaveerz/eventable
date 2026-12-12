import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type {
  ZoneCreate,
  ZoneResponse,
  ZoneTreeResponse,
  ZoneUpdate,
} from "@/lib/types";

export function useZoneTree(eventId: string | undefined) {
  return useQuery<ZoneTreeResponse>({
    queryKey: ["zone-tree", eventId],
    queryFn: async () => {
      const response = await api.get<ZoneTreeResponse>(
        `/events/${eventId}/zones/tree`
      );
      return response.data;
    },
    enabled: Boolean(eventId),
  });
}

export function useZones(eventId: string | undefined) {
  return useQuery<ZoneResponse[]>({
    queryKey: ["zones", eventId],
    queryFn: async () => {
      const response = await api.get<ZoneResponse[]>(`/events/${eventId}/zones/`);
      return response.data;
    },
    enabled: Boolean(eventId),
  });
}

export function useCreateZone(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation<ZoneResponse, unknown, ZoneCreate>({
    mutationFn: async (payload: ZoneCreate) => {
      const response = await api.post<ZoneResponse>(
        `/events/${eventId}/zones/`,
        payload
      );
      return response.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["zone-tree", eventId] });
      void queryClient.invalidateQueries({ queryKey: ["zones", eventId] });
    },
  });
}

export function useUpdateZone(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation<
    ZoneResponse,
    unknown,
    { zoneId: string; data: ZoneUpdate }
  >({
    mutationFn: async ({ zoneId, data }) => {
      const response = await api.put<ZoneResponse>(
        `/events/${eventId}/zones/${zoneId}`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["zone-tree", eventId] });
      void queryClient.invalidateQueries({ queryKey: ["zones", eventId] });
      void queryClient.invalidateQueries({
        queryKey: ["requirements-detailed", eventId],
      });
    },
  });
}

export function useReorderZones(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation<unknown, unknown, { zone_ids: string[] }>({
    mutationFn: async (payload) => {
      const response = await api.post(
        `/events/${eventId}/zones/reorder`,
        payload
      );
      return response.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["zone-tree", eventId] });
      void queryClient.invalidateQueries({ queryKey: ["zones", eventId] });
    },
  });
}

export function useDeleteZone(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation<void, unknown, string>({
    mutationFn: async (zoneId: string) => {
      await api.delete(`/events/${eventId}/zones/${zoneId}`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["zone-tree", eventId] });
      void queryClient.invalidateQueries({ queryKey: ["zones", eventId] });
      void queryClient.invalidateQueries({
        queryKey: ["requirements-detailed", eventId],
      });
      void queryClient.invalidateQueries({ queryKey: ["event-stats", eventId] });
    },
  });
}
