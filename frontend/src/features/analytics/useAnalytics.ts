import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { api } from "@/lib/api";
import type {
  AnalysisResult,
  AnalyzeRequest,
  FeedbackCategory,
  FeedbackResponse,
  FeedbackSentiment,
  FeedbackSummary,
  InsightsResponse,
} from "@/lib/types";

export interface FeedbackQueryParams {
  minRating?: number;
  maxRating?: number;
  limit?: number;
  offset?: number;
}

export interface CategorizedFeedbackQueryParams {
  category?: FeedbackCategory | "";
  sentiment?: FeedbackSentiment | "";
  minConfidence?: number;
  limit?: number;
  offset?: number;
}

export function getErrorStatus(error: unknown): number | null {
  if (axios.isAxiosError(error)) {
    return error.response?.status ?? null;
  }
  return null;
}

export function isServiceUnavailableError(error: unknown): boolean {
  return getErrorStatus(error) === 503;
}

function shouldRetryCategorized(failureCount: number, error: unknown): boolean {
  if (getErrorStatus(error) === 503) {
    return false;
  }
  return failureCount < 2;
}

function shouldRetryInsights(failureCount: number, error: unknown): boolean {
  const status = getErrorStatus(error);
  if (status === 400 || status === 503) {
    return false;
  }
  return failureCount < 2;
}

export function useFeedback(
  eventId: string,
  { minRating, maxRating, limit = 50, offset = 0 }: FeedbackQueryParams = {}
) {
  return useQuery<FeedbackResponse[]>({
    queryKey: [
      "feedback",
      eventId,
      minRating ?? null,
      maxRating ?? null,
      limit,
      offset,
    ],
    queryFn: async () => {
      const params: Record<string, number> = { limit, offset };
      if (typeof minRating === "number") {
        params.min_rating = minRating;
      }
      if (typeof maxRating === "number") {
        params.max_rating = maxRating;
      }
      const response = await api.get<FeedbackResponse[]>(
        `/events/${eventId}/feedback`,
        { params }
      );
      return response.data;
    },
    enabled: Boolean(eventId),
  });
}

export function useFeedbackSummary(eventId: string) {
  return useQuery<FeedbackSummary>({
    queryKey: ["feedback-summary", eventId],
    queryFn: async () => {
      const response = await api.get<FeedbackSummary>(
        `/events/${eventId}/feedback/summary`
      );
      return response.data;
    },
    enabled: Boolean(eventId),
  });
}

export function useAnalyzeFeedback(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation<AnalysisResult, unknown, AnalyzeRequest>({
    mutationFn: async (payload: AnalyzeRequest) => {
      const response = await api.post<AnalysisResult>(
        `/events/${eventId}/analyze-feedback`,
        payload
      );
      return response.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["feedback", eventId] });
      void queryClient.invalidateQueries({
        queryKey: ["feedback-summary", eventId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["feedback-categorized", eventId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["event-insights", eventId],
      });
    },
  });
}

export function useCategorizedFeedback(
  eventId: string,
  {
    category,
    sentiment,
    minConfidence,
    limit = 50,
    offset = 0,
  }: CategorizedFeedbackQueryParams = {},
  enabled = true
) {
  return useQuery<FeedbackResponse[]>({
    queryKey: [
      "feedback-categorized",
      eventId,
      category || "ALL",
      sentiment || "ALL",
      minConfidence ?? null,
      limit,
      offset,
    ],
    queryFn: async () => {
      const params: Record<string, string | number> = { limit, offset };
      if (category) {
        params.category = category;
      }
      if (sentiment) {
        params.sentiment = sentiment;
      }
      if (typeof minConfidence === "number") {
        params.min_confidence = minConfidence;
      }
      const response = await api.get<FeedbackResponse[]>(
        `/events/${eventId}/feedback/categorized`,
        { params }
      );
      return response.data;
    },
    enabled: Boolean(eventId) && enabled,
    retry: shouldRetryCategorized,
  });
}

export function useEventInsights(eventId: string, enabled = true) {
  return useQuery<InsightsResponse>({
    queryKey: ["event-insights", eventId],
    queryFn: async () => {
      const response = await api.get<InsightsResponse>(
        `/events/${eventId}/insights`
      );
      return response.data;
    },
    enabled: Boolean(eventId) && enabled,
    retry: shouldRetryInsights,
  });
}
