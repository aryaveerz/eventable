import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type {
  AssignmentResponse,
  MyTasksResponse,
  VerificationCreate,
  VerificationHistory,
  VerificationResponse,
} from "@/lib/types";

export function useMyTasks() {
  return useQuery({
    queryKey: ["volunteer-tasks"],
    queryFn: async (): Promise<MyTasksResponse> => {
      const response = await api.get<MyTasksResponse>("/volunteer/my-tasks");
      return response.data;
    },
  });
}

export function useStartAssignment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (assignmentId: string): Promise<AssignmentResponse> => {
      const response = await api.put<AssignmentResponse>(
        `/assignments/${assignmentId}/status`,
        { status: "IN_PROGRESS" },
      );
      return response.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["volunteer-tasks"] });
      void queryClient.invalidateQueries({
        queryKey: ["requirements-detailed"],
      });
      void queryClient.invalidateQueries({ queryKey: ["event-stats"] });
    },
  });
}

export function useSubmitVerification() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      assignmentId,
      payload,
    }: {
      assignmentId: string;
      payload: VerificationCreate;
    }): Promise<VerificationResponse> => {
      const response = await api.post<VerificationResponse>(
        `/assignments/${assignmentId}/verify`,
        payload,
      );
      return response.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["volunteer-tasks"] });
      void queryClient.invalidateQueries({
        queryKey: ["requirements-detailed"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["verification-history"],
      });
      void queryClient.invalidateQueries({ queryKey: ["event-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["issues"] });
    },
  });
}

export function useVerificationHistory(requirementId: string | null) {
  return useQuery({
    queryKey: ["verification-history", requirementId],
    queryFn: async (): Promise<VerificationHistory> => {
      const response = await api.get<VerificationHistory>(
        `/requirements/${requirementId}/history`,
      );
      return response.data;
    },
    enabled: Boolean(requirementId),
  });
}
