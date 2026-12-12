import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type {
  AccessibilityPillar,
  AssignmentResponse,
  RequirementCreate,
  RequirementResponse,
  RequirementUpdate,
  RequirementWithDetails,
  UserResponse,
  ZoneResponse,
} from "@/lib/types";

export function useRequirementsDetailed(
  eventId: string,
  pillar?: AccessibilityPillar,
) {
  return useQuery({
    queryKey: ["requirements-detailed", eventId, pillar ?? "ALL"],
    queryFn: async (): Promise<RequirementWithDetails[]> => {
      const response = await api.get<RequirementWithDetails[]>(
        `/events/${eventId}/requirements/detailed`,
        {
          params: pillar ? { pillar } : undefined,
        },
      );
      return response.data;
    },
    enabled: Boolean(eventId),
  });
}

export function useEventZones(eventId: string) {
  return useQuery({
    queryKey: ["zones", eventId],
    queryFn: async (): Promise<ZoneResponse[]> => {
      const response = await api.get<ZoneResponse[]>(
        `/events/${eventId}/zones/`,
      );
      return response.data;
    },
    enabled: Boolean(eventId),
  });
}

export function useCreateRequirement(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      payload: RequirementCreate,
    ): Promise<RequirementResponse> => {
      const response = await api.post<RequirementResponse>(
        `/events/${eventId}/requirements`,
        payload,
      );
      return response.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["requirements-detailed", eventId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["event-stats", eventId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["event", eventId],
      });
    },
  });
}

export function useUpdateRequirement(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      requirementId,
      data,
    }: {
      requirementId: string;
      data: RequirementUpdate;
    }): Promise<RequirementResponse> => {
      const response = await api.put<RequirementResponse>(
        `/requirements/${requirementId}`,
        data,
      );
      return response.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["requirements-detailed", eventId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["event-stats", eventId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["event", eventId],
      });
    },
  });
}

export function useDeleteRequirement(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (requirementId: string): Promise<void> => {
      await api.delete(`/requirements/${requirementId}`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["requirements-detailed", eventId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["event-stats", eventId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["event", eventId],
      });
    },
  });
}

export function useOrgVolunteers(enabled = true) {
  return useQuery({
    queryKey: ["org-volunteers"],
    queryFn: async (): Promise<UserResponse[]> => {
      const response = await api.get<UserResponse[]>("/auth/volunteers");
      return response.data;
    },
    enabled,
  });
}

export function useAssignRequirement(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      requirementId,
      volunteerId,
    }: {
      requirementId: string;
      volunteerId: string;
    }): Promise<AssignmentResponse> => {
      const response = await api.post<AssignmentResponse>(
        `/requirements/${requirementId}/assign`,
        { volunteer_id: volunteerId },
      );
      return response.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["requirements-detailed", eventId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["assignments-summary", eventId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["event-stats", eventId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["volunteer-tasks"],
      });
    },
  });
}

export interface CreateVolunteerPayload {
  email: string;
  password: string;
  full_name?: string | null;
}

export function useCreateVolunteer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateVolunteerPayload): Promise<UserResponse> => {
      const response = await api.post<UserResponse>("/auth/volunteers", payload);
      return response.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["org-volunteers"],
      });
    },
  });
}

export function useCancelAssignment(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (assignmentId: string): Promise<void> => {
      await api.delete(`/assignments/${assignmentId}`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["requirements-detailed", eventId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["assignments-summary", eventId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["event-stats", eventId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["volunteer-tasks"],
      });
    },
  });
}
