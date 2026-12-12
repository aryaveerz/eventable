import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { UserResponse } from "@/lib/types";

export type VolunteerApplicationStatus = "PENDING" | "SELECTED" | "REJECTED";

export interface VolunteerFormStatusResponse {
  event_id: string;
  is_open: boolean;
  closes_at: string | null;
  is_accepting_applications: boolean;
}

export interface VolunteerApplicationResponse {
  id: string;
  event_id: string;
  organization_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  availability_notes: string | null;
  status: VolunteerApplicationStatus;
  created_at: string;
  updated_at: string;
}

export interface VolunteerApplicationCreatePayload {
  full_name: string;
  email: string;
  phone?: string | null;
  availability_notes?: string | null;
}

export interface VolunteerFormConfigPayload {
  is_open: boolean;
  closes_at: string | null;
}

export interface VolunteerApplicationSelectResponse {
  application: VolunteerApplicationResponse;
  volunteer: UserResponse;
}

export function usePublicVolunteerFormStatus(eventId: string | undefined) {
  return useQuery({
    queryKey: ["public-volunteer-form", eventId],
    queryFn: async (): Promise<VolunteerFormStatusResponse> => {
      const response = await api.get<VolunteerFormStatusResponse>(
        `/public/events/${eventId}/volunteer-form`
      );
      return response.data;
    },
    enabled: Boolean(eventId),
    retry: false,
  });
}

export function useSubmitVolunteerApplication(eventId: string) {
  return useMutation({
    mutationFn: async (
      payload: VolunteerApplicationCreatePayload
    ): Promise<VolunteerApplicationResponse> => {
      const response = await api.post<VolunteerApplicationResponse>(
        `/public/events/${eventId}/volunteer-apply`,
        payload
      );
      return response.data;
    },
  });
}

export function useAdminVolunteerFormStatus(eventId: string | undefined) {
  return useQuery({
    queryKey: ["admin-volunteer-form", eventId],
    queryFn: async (): Promise<VolunteerFormStatusResponse> => {
      const response = await api.get<VolunteerFormStatusResponse>(
        `/events/${eventId}/volunteer-form`
      );
      return response.data;
    },
    enabled: Boolean(eventId),
  });
}

export function useUpdateVolunteerFormConfig(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      payload: VolunteerFormConfigPayload
    ): Promise<VolunteerFormStatusResponse> => {
      const response = await api.put<VolunteerFormStatusResponse>(
        `/events/${eventId}/volunteer-form`,
        payload
      );
      return response.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["admin-volunteer-form", eventId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["public-volunteer-form", eventId],
      });
    },
  });
}

export function useEventVolunteerApplications(eventId: string | undefined) {
  return useQuery({
    queryKey: ["event-volunteer-applications", eventId],
    queryFn: async (): Promise<VolunteerApplicationResponse[]> => {
      const response = await api.get<VolunteerApplicationResponse[]>(
        `/events/${eventId}/volunteer-applications`
      );
      return response.data;
    },
    enabled: Boolean(eventId),
  });
}

export function useSelectVolunteerApplication(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      applicationId,
      password,
    }: {
      applicationId: string;
      password: string;
    }): Promise<VolunteerApplicationSelectResponse> => {
      const response = await api.post<VolunteerApplicationSelectResponse>(
        `/events/${eventId}/volunteer-applications/${applicationId}/select`,
        { password }
      );
      return response.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["event-volunteer-applications", eventId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["org-volunteers"],
      });
    },
  });
}

export interface BulkVolunteerItemPayload {
  full_name: string | null;
  email: string;
  password: string;
}

export function useCreateVolunteersBulk() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      volunteers: BulkVolunteerItemPayload[]
    ): Promise<UserResponse[]> => {
      const response = await api.post<UserResponse[]>("/auth/volunteers/bulk", {
        volunteers,
      });
      return response.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["org-volunteers"],
      });
    },
  });
}

export function useRejectVolunteerApplication(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      applicationId: string
    ): Promise<VolunteerApplicationResponse> => {
      const response = await api.post<VolunteerApplicationResponse>(
        `/events/${eventId}/volunteer-applications/${applicationId}/reject`
      );
      return response.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["event-volunteer-applications", eventId],
      });
    },
  });
}
