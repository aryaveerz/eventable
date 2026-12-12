import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Sparkles,
} from "lucide-react";
import {
  Badge,
  Button,
  EmptyState,
  Skeleton,
  type BadgeVariant,
} from "@/components/ui";
import { formatRequirementType } from "@/lib/constants";
import { parseApiError } from "@/lib/errors";
import { formatDateTime } from "@/lib/formatters";
import type { FeedbackCategory, InsightsResponse, PillarInsight } from "@/lib/types";
import { getErrorStatus } from "./useAnalytics";

export interface AiInsightsPanelProps {
  eventId: string;
  insights: InsightsResponse | undefined;
  isLoading: boolean;
  error: unknown;
  onRunAnalysis: () => void;
  isAnalyzing: boolean;
}

const PILLAR_LABELS: Record<FeedbackCategory, string> = {
  VENUE: "Venue Access",
  COMMUNICATION: "Communication",
  SEATING: "Seating and Viewing",
  FACILITIES: "Facilities and Assistance",
  UNCATEGORIZED: "Uncategorized",
};

function getPriorityRank(level: string): number {
  const normalized = level.trim().toUpperCase();
  if (normalized === "URGENT" || normalized === "CRITICAL") return 0;
  if (normalized === "HIGH") return 1;
  if (normalized === "MEDIUM") return 2;
  if (normalized === "LOW") return 3;
  return 4;
}

function getPriorityBadgeVariant(level: string): BadgeVariant {
  const normalized = level.trim().toUpperCase();
  if (normalized === "URGENT" || normalized === "CRITICAL" || normalized === "HIGH") {
    return "fail";
  }
  if (normalized === "MEDIUM") {
    return "warn";
  }
  if (normalized === "LOW") {
    return "pass";
  }
  return "neutral";
}

function readNumberField(
  record: Record<string, unknown>,
  key: string
): number | null {
  const val = record[key];
  return typeof val === "number" && Number.isFinite(val) ? val : null;
}

function readStringField(
  record: Record<string, unknown>,
  key: string
): string | null {
  const val = record[key];
  return typeof val === "string" && val.trim().length > 0 ? val : null;
}

function readNumberRecord(
  record: Record<string, unknown>,
  key: string
): Record<string, number> | null {
  const val = record[key];
  if (!val || typeof val !== "object" || Array.isArray(val)) {
    return null;
  }
  const result: Record<string, number> = {};
  for (const [entryKey, entryVal] of Object.entries(val)) {
    if (typeof entryVal === "number" && Number.isFinite(entryVal)) {
      result[entryKey] = entryVal;
    }
  }
  return Object.keys(result).length > 0 ? result : null;
}

function PillarInsightCard({ insight }: { insight: PillarInsight }) {
  const total = insight.total_feedback;
  const posPct = total > 0 ? (insight.positive_count / total) * 100 : 0;
  const neuPct = total > 0 ? (insight.neutral_count / total) * 100 : 0;
  const negPct = total > 0 ? (insight.negative_count / total) * 100 : 0;

  return (
    <div className="rounded-lg border border-[var(--border-default)] bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-[var(--text-primary)]">
            {PILLAR_LABELS[insight.pillar] ?? insight.pillar}
          </h4>
          <p className="font-data mt-0.5 text-xs text-[var(--text-muted)]">
            {insight.total_feedback} reviews, sentiment ratio{" "}
            {insight.sentiment_ratio.toFixed(2)}
          </p>
        </div>
        <Badge variant={getPriorityBadgeVariant(insight.priority_level)}>
          Priority: {insight.priority_level}
        </Badge>
      </div>

      {/* Stacked sentiment bar */}
      <div className="mt-3">
        <div
          className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]"
          aria-label={`Sentiment breakdown for ${insight.pillar}`}
        >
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
        <div className="font-data mt-1.5 flex flex-wrap gap-3 text-xs text-[var(--text-secondary)]">
          <span>Positive: {insight.positive_count}</span>
          <span>Neutral: {insight.neutral_count}</span>
          <span>Negative: {insight.negative_count}</span>
        </div>
      </div>

      {insight.top_positive_themes.length > 0 ? (
        <div className="mt-3">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Top Positive Themes
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {insight.top_positive_themes.map((theme) => (
              <Badge key={theme} variant="pass">
                {theme}
              </Badge>
            ))}
          </div>
        </div>
      ) : null}

      {insight.top_negative_themes.length > 0 ? (
        <div className="mt-3">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Top Negative Themes
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {insight.top_negative_themes.map((theme) => (
              <Badge key={theme} variant="fail">
                {theme}
              </Badge>
            ))}
          </div>
        </div>
      ) : null}

      {insight.related_requirements.length > 0 ? (
        <div className="mt-3 border-t border-[var(--border-default)] pt-2.5">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Related Requirements
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {insight.related_requirements.map((req) => (
              <Badge key={req} variant="neutral">
                {formatRequirementType(req)}
              </Badge>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function AiInsightsPanel({
  eventId,
  insights,
  isLoading,
  error,
  onRunAnalysis,
  isAnalyzing,
}: AiInsightsPanelProps) {
  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Skeleton className="h-44" />
          <Skeleton className="h-44" />
        </div>
      </div>
    );
  }

  const status = getErrorStatus(error);

  if (status === 400) {
    return (
      <EmptyState
        icon={Sparkles}
        title="No categorized feedback yet"
        description="Run AI Analysis to generate insights from categorized attendee feedback."
        action={
          <Button
            type="button"
            variant="primary"
            size="sm"
            leftIcon={<Sparkles className="h-4 w-4" />}
            loading={isAnalyzing}
            onClick={onRunAnalysis}
          >
            Run AI Analysis
          </Button>
        }
      />
    );
  }

  if (status === 503) {
    return (
      <div className="rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] p-4 text-sm text-[var(--status-warn-fg)]">
        AI insights are unavailable while the AI service returns 503. Raw feedback and summary counts remain active in the All Reviews tab.
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] p-4 text-sm text-[var(--status-fail-fg)]"
      >
        {parseApiError(error).message}
      </div>
    );
  }

  if (!insights) {
    return null;
  }

  const correlation = insights.feedback_vs_verification_correlation;
  const feedbackTotal = readNumberField(correlation, "feedback_total");
  const verificationTotal = readNumberField(correlation, "verification_total");
  const alignmentAnalysis = readStringField(correlation, "alignment_analysis");
  const negativeByPillar = readNumberRecord(
    correlation,
    "negative_feedback_by_pillar"
  );

  return (
    <div className="space-y-6">
      {/* Executive Summary Card */}
      <section
        aria-label="Executive summary"
        className="rounded-lg border border-[var(--border-default)] bg-white p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-default)] pb-4">
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              Executive Summary
            </h3>
            <p className="font-data mt-1 text-xs text-[var(--text-muted)]">
              Generated {formatDateTime(insights.analysis_timestamp)}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-1.5">
              <p className="text-[11px] font-medium text-[var(--text-muted)]">
                Sentiment Score
              </p>
              <p className="font-data text-sm font-semibold text-[var(--text-primary)]">
                {insights.overall_sentiment_score.toFixed(2)}
              </p>
            </div>
            <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-1.5">
              <p className="text-[11px] font-medium text-[var(--text-muted)]">
                Analyzed
              </p>
              <p className="font-data text-sm font-semibold text-[var(--text-primary)]">
                {insights.total_feedback_analyzed}
              </p>
            </div>
            <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-1.5">
              <p className="text-[11px] font-medium text-[var(--text-muted)]">
                Avg Confidence
              </p>
              <p className="font-data text-sm font-semibold text-[var(--text-primary)]">
                {Math.round(insights.average_confidence * 100)}%
              </p>
            </div>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[var(--text-primary)]">
          {insights.summary}
        </p>
      </section>

      {/* Strengths vs Improvements (2-column hairline split) */}
      <section
        aria-label="Strengths and improvements"
        className="grid grid-cols-1 divide-y divide-[var(--border-default)] overflow-hidden rounded-lg border border-[var(--border-default)] bg-white md:grid-cols-2 md:divide-x md:divide-y-0"
      >
        <div className="p-5">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Strengths
          </h3>
          {insights.strengths.length > 0 ? (
            <ul className="mt-3 space-y-2.5 text-sm text-[var(--text-secondary)]">
              {insights.strengths.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-pass-fg)]"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-[var(--text-muted)]">
              No strengths highlighted yet.
            </p>
          )}
        </div>

        <div className="p-5">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Improvements Needed
          </h3>
          {insights.improvements_needed.length > 0 ? (
            <ul className="mt-3 space-y-2.5 text-sm text-[var(--text-secondary)]">
              {insights.improvements_needed.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-warn-fg)]"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-[var(--text-muted)]">
              No improvements flagged.
            </p>
          )}
        </div>
      </section>

      {/* Recommendations and Priority Queue */}
      <section
        aria-label="Recommendations and priority queue"
        className="grid grid-cols-1 gap-4 lg:grid-cols-2"
      >
        <div className="rounded-lg border border-[var(--border-default)] bg-white p-5">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Recommendations
          </h3>
          {insights.recommendations.length > 0 ? (
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-[var(--text-secondary)]">
              {insights.recommendations.map((rec) => (
                <li key={rec}>{rec}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-[var(--text-muted)]">
              No recommendations available.
            </p>
          )}
        </div>

        <div className="rounded-lg border border-[var(--border-default)] bg-white p-5">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Priority Queue
          </h3>
          <div className="mt-3 space-y-3">
            {insights.urgent_issues.length > 0 ? (
              <div>
                <Badge variant="fail">Urgent</Badge>
                <ul className="mt-1.5 space-y-1 text-sm text-[var(--text-secondary)]">
                  {insights.urgent_issues.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {insights.high_priority_issues.length > 0 ? (
              <div>
                <Badge variant="info">High Priority</Badge>
                <ul className="mt-1.5 space-y-1 text-sm text-[var(--text-secondary)]">
                  {insights.high_priority_issues.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {insights.medium_priority_issues.length > 0 ? (
              <div>
                <Badge variant="warn">Medium Priority</Badge>
                <ul className="mt-1.5 space-y-1 text-sm text-[var(--text-secondary)]">
                  {insights.medium_priority_issues.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {insights.urgent_issues.length === 0 &&
            insights.high_priority_issues.length === 0 &&
            insights.medium_priority_issues.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">
                No prioritized issues reported.
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {/* Pillar Insights */}
      {insights.pillar_insights.length > 0 ? (
        <section aria-label="Pillar insights" className="space-y-3">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Pillar Breakdown
          </h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[...insights.pillar_insights]
              .sort(
                (a, b) =>
                  getPriorityRank(a.priority_level) -
                  getPriorityRank(b.priority_level)
              )
              .map((pillar) => (
                <PillarInsightCard key={pillar.pillar} insight={pillar} />
              ))}
          </div>
        </section>
      ) : null}

      {/* Feedback vs Verification Correlation */}
      <section
        aria-label="Feedback and verification correlation"
        className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Feedback vs. Verification Correlation
          </h3>
          <Link
            to={`/admin/events/${eventId}?tab=issues`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent)] hover:underline"
          >
            <span>Open Issues Tab</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-md border border-[var(--border-default)] bg-white p-3">
            <p className="text-xs text-[var(--text-muted)]">Feedback Total</p>
            <p className="font-data mt-1 text-lg font-semibold text-[var(--text-primary)]">
              {feedbackTotal ?? insights.total_feedback_analyzed}
            </p>
          </div>
          <div className="rounded-md border border-[var(--border-default)] bg-white p-3">
            <p className="text-xs text-[var(--text-muted)]">
              Verification Total
            </p>
            <p className="font-data mt-1 text-lg font-semibold text-[var(--text-primary)]">
              {verificationTotal ?? 0}
            </p>
          </div>
          {negativeByPillar
            ? Object.entries(negativeByPillar).map(([pillar, count]) => (
                <div
                  key={pillar}
                  className="rounded-md border border-[var(--border-default)] bg-white p-3"
                >
                  <p className="text-xs text-[var(--text-muted)]">
                    Negative ({pillar})
                  </p>
                  <p className="font-data mt-1 text-lg font-semibold text-[var(--text-primary)]">
                    {count}
                  </p>
                </div>
              ))
            : null}
        </div>

        {alignmentAnalysis ? (
          <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
            {alignmentAnalysis}
          </p>
        ) : null}
      </section>
    </div>
  );
}
