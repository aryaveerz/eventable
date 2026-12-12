import { useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { MessageSquare, Star } from "lucide-react";
import { Badge, EmptyState, type BadgeVariant } from "@/components/ui";
import { formatDateTime } from "@/lib/formatters";
import type {
  FeedbackCategory,
  FeedbackResponse,
  FeedbackSentiment,
} from "@/lib/types";

export interface VirtualizedFeedbackListProps {
  reviews: FeedbackResponse[];
  emptyTitle?: string;
  emptyDescription?: string;
}

const CATEGORY_LABELS: Record<FeedbackCategory, string> = {
  VENUE: "Venue",
  COMMUNICATION: "Communication",
  SEATING: "Seating",
  FACILITIES: "Facilities",
  UNCATEGORIZED: "Uncategorized",
};

const SENTIMENT_VARIANTS: Record<FeedbackSentiment, BadgeVariant> = {
  POSITIVE: "pass",
  NEUTRAL: "neutral",
  NEGATIVE: "fail",
};

const SENTIMENT_LABELS: Record<FeedbackSentiment, string> = {
  POSITIVE: "Positive",
  NEUTRAL: "Neutral",
  NEGATIVE: "Negative",
};

export function VirtualizedFeedbackList({
  reviews,
  emptyTitle = "No feedback reviews yet",
  emptyDescription = "Attendee reviews will appear here once submitted.",
}: VirtualizedFeedbackListProps) {
  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: reviews.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 116,
    overscan: 6,
    useFlushSync: false,
  });

  if (reviews.length === 0) {
    return (
      <EmptyState
        icon={MessageSquare}
        title={emptyTitle}
        description={emptyDescription}
      />
    );
  }

  const virtualItems = virtualizer.getVirtualItems();

  return (
    <div
      ref={parentRef}
      className="relative max-h-[640px] overflow-auto rounded-lg border border-[#E2E8F0] bg-white contain-strict"
      aria-label="Attendee feedback list"
    >
      <div
        style={{
          height: `${virtualizer.getTotalSize()}px`,
          width: "100%",
          position: "relative",
        }}
      >
        {virtualItems.map((virtualItem) => {
          const review = reviews[virtualItem.index];
          if (!review) return null;

          const confidence = review.ai_confidence;
          const needsReview =
            typeof confidence === "number" && confidence < 0.7;

          return (
            <div
              key={review.id}
              ref={virtualizer.measureElement}
              data-index={virtualItem.index}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                transform: `translateY(${virtualItem.start}px)`,
              }}
              className="border-b border-[#E2E8F0] px-4 py-3.5 last:border-b-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2.5 text-xs">
                  <span className="font-data inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 font-semibold text-[#0F172A]">
                    <Star
                      className="h-3.5 w-3.5 fill-[#B45309] text-[#B45309]"
                      aria-hidden="true"
                    />
                    <span>{review.rating} / 5</span>
                  </span>

                  <span className="font-medium text-[#0F172A]">
                    {review.attendee_name?.trim() || "Anonymous"}
                  </span>

                  <span className="font-data text-[#64748B]">
                    {formatDateTime(review.submitted_at)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {review.ai_category ? (
                    <Badge variant="accent">
                      {CATEGORY_LABELS[review.ai_category] ?? review.ai_category}
                    </Badge>
                  ) : null}

                  {review.ai_sentiment ? (
                    <Badge variant={SENTIMENT_VARIANTS[review.ai_sentiment]}>
                      {SENTIMENT_LABELS[review.ai_sentiment] ??
                        review.ai_sentiment}
                    </Badge>
                  ) : null}

                  {typeof confidence === "number" ? (
                    <span className="font-data text-xs text-[#475569]">
                      {Math.round(confidence * 100)}%
                    </span>
                  ) : null}

                  {needsReview ? (
                    <Badge variant="warn">Needs review</Badge>
                  ) : null}
                </div>
              </div>

              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#0F172A]">
                {review.comment}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
