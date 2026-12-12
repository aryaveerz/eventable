import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type {
  IssueResponse,
  IssueSeverity,
  IssueStatus,
  IssueSummary,
  IssueUpdate,
  IssueWithDetails,
} from "@/lib/types";

export function useEventIssues(
  eventId: string,
  statusFilter?: IssueStatus | "",
  severityFilter?: IssueSeverity | ""
) {
  return useQuery<IssueWithDetails[]>({
    queryKey: [
      "issues",
      eventId,
      statusFilter || "ALL",
      severityFilter || "ALL",
    ],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (statusFilter) {
        params.status_filter = statusFilter;
      }
      if (severityFilter) {
        params.severity_filter = severityFilter;
      }
      const response = await api.get<IssueWithDetails[]>(
        `/events/${eventId}/issues`,
        { params }
      );
      return response.data;
    },
    enabled: Boolean(eventId),
  });
}

export function useIssueSummary(eventId: string) {
  return useQuery<IssueSummary>({
    queryKey: ["issue-summary", eventId],
    queryFn: async () => {
      const response = await api.get<IssueSummary>(
        `/events/${eventId}/issues/summary`
      );
      return response.data;
    },
    enabled: Boolean(eventId),
  });
}

export interface UpdateIssueVariables {
  issueId: string;
  payload: IssueUpdate;
}

export function useUpdateIssue(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation<IssueResponse, unknown, UpdateIssueVariables>({
    mutationFn: async ({ issueId, payload }) => {
      const response = await api.put<IssueResponse>(
        `/issues/${issueId}`,
        payload
      );
      return response.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["issues", eventId] });
      void queryClient.invalidateQueries({
        queryKey: ["issue-summary", eventId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["event-stats", eventId],
      });
    },
  });
}
