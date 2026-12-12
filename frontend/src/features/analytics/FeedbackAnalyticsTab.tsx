import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import {
  Button,
  Select,
  Skeleton,
  Tabs,
  type SelectOption,
  type TabItem,
} from "@/components/ui";
import { parseApiError } from "@/lib/errors";
import type { FeedbackCategory, FeedbackSentiment } from "@/lib/types";
import { AiInsightsPanel } from "./AiInsightsPanel";
import {
  isServiceUnavailableError,
  useAnalyzeFeedback,
  useCategorizedFeedback,
  useEventInsights,
  useFeedback,
  useFeedbackSummary,
} from "./useAnalytics";
import { VirtualizedFeedbackList } from "./VirtualizedFeedbackList";

export interface FeedbackAnalyticsTabProps {
  eventId: string;
}

const PAGE_LIMIT = 50;

const RATING_OPTIONS: SelectOption[] = [
  { value: "", label: "Any rating" },
  { value: "5", label: "5 stars" },
  { value: "4", label: "4 stars" },
  { value: "3", label: "3 stars" },
  { value: "2", label: "2 stars" },
  { value: "1", label: "1 star" },
];

const SENTIMENT_OPTIONS: SelectOption[] = [
  { value: "", label: "All sentiments" },
  { value: "POSITIVE", label: "Positive" },
  { value: "NEUTRAL", label: "Neutral" },
  { value: "NEGATIVE", label: "Negative" },
];

type ConfidenceFilter = "" | "0.7" | "0.85" | "needs_review";

const CONFIDENCE_FILTER_OPTIONS: SelectOption[] = [
  { value: "", label: "All confidence levels" },
  { value: "0.7", label: ">= 0.70" },
  { value: "0.85", label: ">= 0.85" },
  { value: "needs_review", label: "< 0.70 (Needs review)" },
];

const CATEGORY_CHIPS: Array<{ value: FeedbackCategory | ""; label: string }> = [
  { value: "", label: "All" },
  { value: "VENUE", label: "VENUE" },
  { value: "COMMUNICATION", label: "COMMUNICATION" },
  { value: "SEATING", label: "SEATING" },
  { value: "FACILITIES", label: "FACILITIES" },
  { value: "UNCATEGORIZED", label: "UNCATEGORIZED" },
];

const PILLAR_KEYS: FeedbackCategory[] = [
  "VENUE",
  "COMMUNICATION",
  "SEATING",
  "FACILITIES",
  "UNCATEGORIZED",
];

export function FeedbackAnalyticsTab({ eventId }: FeedbackAnalyticsTabProps) {
  const [activeSubTab, setActiveSubTab] = useState<string>("all");

  // AI analysis options
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [minConfidenceInput, setMinConfidenceInput] = useState<string>("0.70");
  const [forceReanalyze, setForceReanalyze] = useState(false);

  // All Reviews filters + pagination
  const [minRating, setMinRating] = useState<string>("");
  const [maxRating, setMaxRating] = useState<string>("");
  const [allOffset, setAllOffset] = useState(0);

  // Categorized Reviews filters + pagination
  const [categoryFilter, setCategoryFilter] = useState<FeedbackCategory | "">(
    ""
  );
  const [sentimentFilter, setSentimentFilter] = useState<
    FeedbackSentiment | ""
  >("");
  const [confidenceFilter, setConfidenceFilter] =
    useState<ConfidenceFilter>("");
  const [catOffset, setCatOffset] = useState(0);

  const summaryQuery = useFeedbackSummary(eventId);
  const analyzeMutation = useAnalyzeFeedback(eventId);

  const feedbackQuery = useFeedback(eventId, {
    minRating: minRating ? Number(minRating) : undefined,
    maxRating: maxRating ? Number(maxRating) : undefined,
    limit: PAGE_LIMIT,
    offset: allOffset,
  });

  const apiMinConfidence =
    confidenceFilter === "0.7"
      ? 0.7
      : confidenceFilter === "0.85"
        ? 0.85
        : undefined;

  const categorizedQuery = useCategorizedFeedback(
    eventId,
    {
      category: categoryFilter,
      sentiment: sentimentFilter,
      minConfidence: apiMinConfidence,
      limit: PAGE_LIMIT,
      offset: catOffset,
    },
    activeSubTab === "categorized"
  );

  const insightsQuery = useEventInsights(
    eventId,
    activeSubTab === "insights"
  );

  const handleRunAnalysis = async () => {
    const parsedConf = Number(minConfidenceInput);
    const validConf =
      Number.isFinite(parsedConf) && parsedConf >= 0 && parsedConf <= 1
        ? parsedConf
        : 0.7;

    try {
      const result = await analyzeMutation.mutateAsync({
        min_confidence: validConf,
        force_reanalyze: forceReanalyze,
      });
      toast.success(
        `Analyzed ${result.analyzed_count} reviews in ${result.duration_seconds.toFixed(1)}s.`
      );
    } catch (error) {
      if (!isServiceUnavailableError(error)) {
        toast.error(parseApiError(error).message);
      }
    }
  };

  const has503 =
    isServiceUnavailableError(analyzeMutation.error) ||
    isServiceUnavailableError(categorizedQuery.error) ||
    isServiceUnavailableError(insightsQuery.error);

  const handleRetryAi = () => {
    if (activeSubTab === "categorized") {
      void categorizedQuery.refetch();
    } else if (activeSubTab === "insights") {
      void insightsQuery.refetch();
    } else {
      void handleRunAnalysis();
    }
  };

  const filteredCategorizedReviews = useMemo(() => {
    const list = categorizedQuery.data ?? [];
    if (confidenceFilter === "needs_review") {
      return list.filter(
        (item) =>
          typeof item.ai_confidence === "number" && item.ai_confidence < 0.7
      );
    }
    return list;
  }, [categorizedQuery.data, confidenceFilter]);

  const summary = summaryQuery.data;
  const totalFeedback = summary?.total_feedback ?? 0;

  const sentimentTotal =
    (summary?.positive_count ?? 0) +
    (summary?.neutral_count ?? 0) +
    (summary?.negative_count ?? 0);
  const posPct =
    sentimentTotal > 0 ? ((summary?.positive_count ?? 0) / sentimentTotal) * 100 : 0;
  const neuPct =
    sentimentTotal > 0 ? ((summary?.neutral_count ?? 0) / sentimentTotal) * 100 : 0;
  const negPct =
    sentimentTotal > 0 ? ((summary?.negative_count ?? 0) / sentimentTotal) * 100 : 0;

  const allReviews = feedbackQuery.data ?? [];

  const subTabs: TabItem[] = [
    {
      id: "all",
      label: "All Reviews",
      count: summary?.total_feedback,
      content: (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4">
            <div className="grid w-full grid-cols-1 gap-4 sm:w-auto sm:grid-cols-2">
              <Select
                label="Min rating"
                value={minRating}
                onChange={(e) => {
                  setMinRating(e.target.value);
                  setAllOffset(0);
                }}
                options={RATING_OPTIONS}
                containerClassName="sm:w-40"
              />
              <Select
                label="Max rating"
                value={maxRating}
                onChange={(e) => {
                  setMaxRating(e.target.value);
                  setAllOffset(0);
                }}
                options={RATING_OPTIONS}
                containerClassName="sm:w-40"
              />
            </div>

            {minRating || maxRating ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setMinRating("");
                  setMaxRating("");
                  setAllOffset(0);
                }}
              >
                Clear rating filter
              </Button>
            ) : null}
          </div>

          {feedbackQuery.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-28" />
              <Skeleton className="h-28" />
              <Skeleton className="h-28" />
            </div>
          ) : feedbackQuery.isError ? (
            <div
              role="alert"
              className="rounded-lg border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] p-4 text-sm text-[var(--status-fail-fg)]"
            >
              {parseApiError(feedbackQuery.error).message}
            </div>
          ) : (
            <>
              <VirtualizedFeedbackList
                reviews={allReviews}
                emptyTitle="No reviews match"
                emptyDescription="No attendee feedback found for the selected rating range."
              />

              <div className="flex items-center justify-between gap-4 pt-1">
                <span className="font-data text-xs text-[var(--text-muted)]">
                  Showing {allReviews.length > 0 ? allOffset + 1 : 0} to{" "}
                  {allOffset + allReviews.length}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    leftIcon={<ChevronLeft className="h-4 w-4" />}
                    disabled={allOffset === 0}
                    onClick={() =>
                      setAllOffset((prev) => Math.max(0, prev - PAGE_LIMIT))
                    }
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    rightIcon={<ChevronRight className="h-4 w-4" />}
                    disabled={allReviews.length < PAGE_LIMIT}
                    onClick={() => setAllOffset((prev) => prev + PAGE_LIMIT)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      ),
    },
    {
      id: "categorized",
      label: "Categorized Reviews",
      content: (
        <div className="space-y-4">
          <div className="space-y-4 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4">
            <div>
              <p className="mb-2 text-xs font-medium text-[var(--text-secondary)]">
                Category
              </p>
              <div className="flex flex-wrap gap-2">
                {CATEGORY_CHIPS.map((chip) => {
                  const selected = categoryFilter === chip.value;
                  return (
                    <button
                      key={chip.label}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setCategoryFilter(chip.value);
                        setCatOffset(0);
                      }}
                      className={[
                        "min-h-[36px] rounded-md border px-3 py-1 text-xs font-medium transition-colors",
                        selected
                          ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent)]"
                          : "border-[var(--border-default)] bg-white text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]",
                      ].join(" ")}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:max-w-xl">
              <Select
                label="Sentiment"
                value={sentimentFilter}
                onChange={(e) => {
                  setSentimentFilter(e.target.value as FeedbackSentiment | "");
                  setCatOffset(0);
                }}
                options={SENTIMENT_OPTIONS}
              />
              <Select
                label="Min confidence"
                value={confidenceFilter}
                onChange={(e) => {
                  setConfidenceFilter(e.target.value as ConfidenceFilter);
                  setCatOffset(0);
                }}
                options={CONFIDENCE_FILTER_OPTIONS}
              />
            </div>
          </div>

          {categorizedQuery.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-28" />
              <Skeleton className="h-28" />
            </div>
          ) : categorizedQuery.isError ? (
            isServiceUnavailableError(categorizedQuery.error) ? (
              <div className="rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] p-4 text-sm text-[var(--status-warn-fg)]">
                Categorized feedback endpoint is unavailable (503). Switch to All Reviews to view raw feedback.
              </div>
            ) : (
              <div
                role="alert"
                className="rounded-lg border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] p-4 text-sm text-[var(--status-fail-fg)]"
              >
                {parseApiError(categorizedQuery.error).message}
              </div>
            )
          ) : (
            <>
              <VirtualizedFeedbackList
                reviews={filteredCategorizedReviews}
                emptyTitle="No categorized reviews found"
                emptyDescription="Run AI Analysis or adjust your category, sentiment, and confidence filters."
              />

              <div className="flex items-center justify-between gap-4 pt-1">
                <span className="font-data text-xs text-[var(--text-muted)]">
                  Showing{" "}
                  {filteredCategorizedReviews.length > 0 ? catOffset + 1 : 0} to{" "}
                  {catOffset + filteredCategorizedReviews.length}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    leftIcon={<ChevronLeft className="h-4 w-4" />}
                    disabled={catOffset === 0}
                    onClick={() =>
                      setCatOffset((prev) => Math.max(0, prev - PAGE_LIMIT))
                    }
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    rightIcon={<ChevronRight className="h-4 w-4" />}
                    disabled={(categorizedQuery.data?.length ?? 0) < PAGE_LIMIT}
                    onClick={() => setCatOffset((prev) => prev + PAGE_LIMIT)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      ),
    },
    {
      id: "insights",
      label: "AI Insights",
      content: (
        <AiInsightsPanel
          eventId={eventId}
          insights={insightsQuery.data}
          isLoading={insightsQuery.isLoading}
          error={insightsQuery.error}
          onRunAnalysis={() => void handleRunAnalysis()}
          isAnalyzing={analyzeMutation.isPending}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Header & Controls */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            Attendee Feedback and AI Insights
          </h2>
          <p className="font-data mt-1 text-xs text-[var(--text-muted)]">
            {totalFeedback} reviews
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            leftIcon={<SlidersHorizontal className="h-4 w-4" />}
            aria-expanded={showAdvanced}
            onClick={() => setShowAdvanced((prev) => !prev)}
          >
            Options
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            leftIcon={<Sparkles className="h-4 w-4" />}
            loading={analyzeMutation.isPending}
            onClick={() => void handleRunAnalysis()}
          >
            Run AI Analysis
          </Button>
        </div>
      </div>

      {/* Optional Analysis Parameters */}
      {showAdvanced ? (
        <div className="flex flex-wrap items-center gap-6 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4">
          <div className="flex items-center gap-2">
            <label
              htmlFor="min-confidence-input"
              className="text-xs font-medium text-[var(--text-secondary)]"
            >
              Min confidence (0 to 1)
            </label>
            <input
              id="min-confidence-input"
              type="number"
              min={0}
              max={1}
              step={0.05}
              value={minConfidenceInput}
              onChange={(e) => setMinConfidenceInput(e.target.value)}
              className="font-data min-h-[36px] w-24 rounded-md border border-[var(--border-strong)] bg-white px-2.5 py-1 text-sm text-[var(--text-primary)]"
            />
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={forceReanalyze}
              onChange={(e) => setForceReanalyze(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--border-strong)] text-[var(--accent)]"
            />
            <span>Force reanalyze all reviews</span>
          </label>
        </div>
      ) : null}

      {/* Post-run receipt banner */}
      {analyzeMutation.data ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--status-pass-border)] bg-[var(--status-pass-bg)] px-4 py-3 text-sm text-[var(--status-pass-fg)]"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="font-data">
              Analyzed {analyzeMutation.data.analyzed_count} reviews in{" "}
              {analyzeMutation.data.duration_seconds.toFixed(1)}s
              {analyzeMutation.data.skipped_count > 0
                ? ` (${analyzeMutation.data.skipped_count} skipped)`
                : ""}
            </span>
          </div>
        </div>
      ) : null}

      {/* Graceful 503 Degraded State Banner */}
      {has503 ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-sm text-[#92400E]"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              AI categorization is currently unavailable in this runtime environment (backend returned 503). All raw attendee feedback and rating statistics remain available.
            </span>
          </div>
          <button
            type="button"
            onClick={handleRetryAi}
            className="text-xs font-semibold underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      ) : null}

      {/* Summary Strip (Database-Computed Exact Counts) */}
      <section aria-label="Feedback summary statistics">
        {summaryQuery.isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
        ) : summary ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-[var(--border-default)] bg-white p-4">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                Total Reviews
              </p>
              <p className="font-data mt-2 text-2xl font-semibold text-[var(--text-primary)]">
                {summary.total_feedback}
              </p>
            </div>

            <div className="rounded-lg border border-[var(--border-default)] bg-white p-4">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                Average Rating
              </p>
              <p className="font-data mt-2 text-2xl font-semibold text-[var(--text-primary)]">
                {summary.average_rating.toFixed(1)} / 5
              </p>
            </div>

            <div className="rounded-lg border border-[var(--border-default)] bg-white p-4">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                Positive / Neutral / Negative
              </p>
              <div className="mt-3 flex h-2 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                {posPct > 0 ? (
                  <div
                    className="bg-[var(--status-pass-fg)]"
                    style={{ width: `${posPct}%` }}
                  />
                ) : null}
                {neuPct > 0 ? (
                  <div
                    className="bg-[var(--border-strong)]"
                    style={{ width: `${neuPct}%` }}
                  />
                ) : null}
                {negPct > 0 ? (
                  <div
                    className="bg-[var(--status-fail-fg)]"
                    style={{ width: `${negPct}%` }}
                  />
                ) : null}
              </div>
              <p className="font-data mt-2 text-xs text-[var(--text-secondary)]">
                {summary.positive_count} / {summary.neutral_count} /{" "}
                {summary.negative_count}
              </p>
            </div>

            <div className="rounded-lg border border-[var(--border-default)] bg-white p-4">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                Categorized by Pillar
              </p>
              <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                {PILLAR_KEYS.map((pillar) => (
                  <div
                    key={pillar}
                    className="flex items-center justify-between gap-1"
                  >
                    <dt className="truncate text-[var(--text-secondary)]">
                      {pillar}
                    </dt>
                    <dd className="font-data font-medium text-[var(--text-primary)]">
                      {summary.by_pillar[pillar] ?? 0}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        ) : null}
      </section>

      {/* Rating Distribution Breakdown (5 down to 1) */}
      {summary ? (
        <section
          aria-label="Rating distribution"
          className="rounded-lg border border-[var(--border-default)] bg-white p-4"
        >
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Rating Distribution
          </h3>
          <div className="mt-3 space-y-2">
            {[5, 4, 3, 2, 1].map((stars) => {
              const count = summary.rating_distribution[stars] ?? 0;
              const pct =
                summary.total_feedback > 0
                  ? Math.round((count / summary.total_feedback) * 100)
                  : 0;
              return (
                <div
                  key={stars}
                  className="grid grid-cols-[4rem_1fr_3.5rem] items-center gap-3 text-xs"
                >
                  <span className="font-data font-medium text-[var(--text-secondary)]">
                    {stars} {stars === 1 ? "star" : "stars"}
                  </span>
                  <div
                    role="progressbar"
                    aria-label={`${stars} star ratings`}
                    aria-valuenow={count}
                    aria-valuemin={0}
                    aria-valuemax={Math.max(summary.total_feedback, 1)}
                    className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]"
                  >
                    <div
                      className="h-full rounded-full bg-[var(--accent)]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="font-data text-right text-[var(--text-secondary)]">
                    {count}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Sub-View Toggle */}
      <Tabs
        items={subTabs}
        activeId={activeSubTab}
        onChange={setActiveSubTab}
        ariaLabel="Feedback and AI analytics views"
      />
    </div>
  );
}
