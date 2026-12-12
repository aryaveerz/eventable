import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

export type MessagePriority = "NORMAL" | "URGENT";
export type MessageStatus = "UNREAD" | "ACKNOWLEDGED" | "DONE";

export interface VolunteerMessageResponse {
  id: string;
  event_id: string;
  event_title: string | null;
  organization_id: string;
  sender_id: string;
  volunteer_id: string;
  volunteer_name: string | null;
  volunteer_email: string | null;
  zone_label: string | null;
  priority: MessagePriority;
  message: string;
  volunteer_reply?: string | null;
  status: MessageStatus;
  created_at: string;
  updated_at: string;
}

export interface SendVolunteerMessagePayload {
  volunteer_id: string;
  zone_label?: string | null;
  priority: MessagePriority;
  message: string;
}

export function useEventVolunteerMessages(eventId: string | undefined) {
  return useQuery({
    queryKey: ["event-volunteer-messages", eventId],
    queryFn: async (): Promise<VolunteerMessageResponse[]> => {
      const response = await api.get<VolunteerMessageResponse[]>(
        `/events/${eventId}/volunteer-messages`
      );
      return response.data;
    },
    enabled: Boolean(eventId),
    refetchInterval: 15_000,
  });
}

export function useSendVolunteerMessage(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      payload: SendVolunteerMessagePayload
    ): Promise<VolunteerMessageResponse> => {
      const response = await api.post<VolunteerMessageResponse>(
        `/events/${eventId}/volunteer-messages`,
        payload
      );
      return response.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["event-volunteer-messages", eventId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["my-volunteer-messages"],
      });
    },
  });
}

export function useMyVolunteerMessages() {
  return useQuery({
    queryKey: ["my-volunteer-messages"],
    queryFn: async (): Promise<VolunteerMessageResponse[]> => {
      const response = await api.get<VolunteerMessageResponse[]>(
        "/volunteer/messages"
      );
      return response.data;
    },
    refetchInterval: 15_000,
    retry: false,
  });
}

export function useUpdateVolunteerMessageStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      messageId,
      status,
      volunteer_reply,
    }: {
      messageId: string;
      status: "ACKNOWLEDGED" | "DONE";
      volunteer_reply?: string | null;
    }): Promise<VolunteerMessageResponse> => {
      const response = await api.patch<VolunteerMessageResponse>(
        `/volunteer/messages/${messageId}`,
        {
          status,
          ...(volunteer_reply ? { volunteer_reply } : {}),
        }
      );
      return response.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["my-volunteer-messages"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["event-volunteer-messages"],
      });
    },
  });
}
