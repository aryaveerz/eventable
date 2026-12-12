"""
Analytics Models

Schemas for AI-powered feedback analysis and insights generation.

This module defines the data structures for EventAble's unique AI analysis system,
which provides context-aware accessibility insights by combining feedback data
with event requirements and verification results.
"""

from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field
from app.utils.enums import FeedbackCategory, FeedbackSentiment


class AnalyzeRequest(BaseModel):
    """
    Request to trigger AI analysis of event feedback.
    
    Optional parameters allow admins to control analysis scope and quality.
    """
    limit: Optional[int] = Field(
        None,
        ge=1,
        le=100,
        description="Maximum number of feedback to analyze (default: all uncategorized)"
    )
    min_confidence: float = Field(
        0.7,
        ge=0.0,
        le=1.0,
        description="Minimum confidence threshold for auto-categorization (default: 0.7)"
    )
    force_reanalyze: bool = Field(
        False,
        description="Re-analyze already categorized feedback"
    )


class FeedbackCategorization(BaseModel):
    """
    AI categorization result for a single feedback comment.
    
    Includes not just category and sentiment, but also:
    - Confidence score (transparency)
    - Related requirements (context-awareness)
    - Key themes extracted from comment
    """
    feedback_id: str
    category: FeedbackCategory
    sentiment: FeedbackSentiment
    confidence: float = Field(..., ge=0.0, le=1.0)
    
    # Context-aware fields
    related_requirement_types: List[str] = Field(
        default_factory=list,
        description="Specific requirement types mentioned in feedback"
    )
    key_themes: List[str] = Field(
        default_factory=list,
        description="Key accessibility themes extracted from comment"
    )
    needs_manual_review: bool = Field(
        False,
        description="True if confidence < threshold or complex feedback"
    )


class CategoryDistribution(BaseModel):
    """
    Distribution of feedback across categories and sentiments.
    
    Used for dashboard visualizations and trend analysis.
    """
    # By category
    by_category: Dict[str, int] = Field(
        default_factory=dict,
        description="Count of feedback per accessibility pillar"
    )
    
    # By sentiment
    by_sentiment: Dict[str, int] = Field(
        default_factory=dict,
        description="Count of feedback by sentiment (POSITIVE/NEUTRAL/NEGATIVE)"
    )
    
    # Cross-tabulation
    category_sentiment_matrix: Dict[str, Dict[str, int]] = Field(
        default_factory=dict,
        description="Nested dict showing sentiment breakdown per category"
    )
    
    # Confidence statistics
    average_confidence: float = Field(
        0.0,
        ge=0.0,
        le=1.0,
        description="Average AI confidence across all categorizations"
    )
    low_confidence_count: int = Field(
        0,
        ge=0,
        description="Count of feedback needing manual review"
    )


class PillarInsight(BaseModel):
    """
    Detailed insights for a specific accessibility pillar.
    
    Goes beyond simple counts - provides actionable intelligence.
    """
    pillar: FeedbackCategory
    total_feedback: int
    positive_count: int
    negative_count: int
    neutral_count: int
    
    # Sentiment ratio
    sentiment_ratio: float = Field(
        ...,
        ge=-1.0,
        le=1.0,
        description="Net sentiment score: (positive - negative) / total"
    )
    
    # Top mentions
    top_positive_themes: List[str] = Field(
        default_factory=list,
        description="Most praised aspects (max 3)"
    )
    top_negative_themes: List[str] = Field(
        default_factory=list,
        description="Most criticized aspects (max 3)"
    )
    
    # Actionable recommendations
    related_requirements: List[str] = Field(
        default_factory=list,
        description="Requirement types mentioned in feedback"
    )
    priority_level: str = Field(
        ...,
        description="URGENT, HIGH, MEDIUM, or LOW based on negative feedback volume"
    )


class InsightsResponse(BaseModel):
    """
    Comprehensive AI-generated insights for an event.

    Combines feedback analysis with accessibility requirements and verification results.
    """
    event_id: str
    event_title: str
    
    # Analysis metadata
    total_feedback_analyzed: int
    analysis_timestamp: datetime
    average_confidence: float = Field(..., ge=0.0, le=1.0)
    
    # Executive summary
    summary: str = Field(
        ...,
        description="High-level overview of accessibility performance (2-3 sentences)"
    )
    overall_sentiment_score: float = Field(
        ...,
        ge=-1.0,
        le=1.0,
        description="Net sentiment: (positive - negative) / total"
    )
    
    # Strengths (what's working well)
    strengths: List[str] = Field(
        ...,
        min_length=0,
        max_length=5,
        description="Top accessibility wins based on positive feedback"
    )
    
    # Areas needing attention
    improvements_needed: List[str] = Field(
        ...,
        min_length=0,
        max_length=5,
        description="Critical issues based on negative feedback and failed requirements"
    )
    
    # Actionable recommendations
    recommendations: List[str] = Field(
        ...,
        min_length=0,
        max_length=5,
        description="Specific, actionable steps to improve accessibility"
    )
    
    # Pillar-specific breakdown
    pillar_insights: List[PillarInsight] = Field(
        default_factory=list,
        description="Detailed analysis for each accessibility pillar"
    )
    
    # Context-aware correlation
    feedback_vs_verification_correlation: Dict[str, Any] = Field(
        default_factory=dict,
        description="How feedback aligns with verification results (unique insight!)"
    )
    
    # Priority matrix
    urgent_issues: List[str] = Field(
        default_factory=list,
        description="Issues requiring immediate attention"
    )
    high_priority_issues: List[str] = Field(
        default_factory=list,
        description="Issues to address before next event"
    )
    medium_priority_issues: List[str] = Field(
        default_factory=list,
        description="Improvement opportunities"
    )


class AnalysisProgress(BaseModel):
    """
    Real-time progress update during AI analysis.
    
    For future: WebSocket updates during long-running analysis.
    """
    total_feedback: int
    processed: int
    remaining: int
    current_batch: int
    estimated_completion_seconds: Optional[int] = None
    
    @property
    def progress_percentage(self) -> float:
        """Calculate completion percentage."""
        if self.total_feedback == 0:
            return 100.0
        return round((self.processed / self.total_feedback) * 100, 2)


class AnalysisResult(BaseModel):
    """
    Result of triggered feedback analysis.
    
    Returns both categorization results and distribution statistics.
    """
    event_id: str
    analyzed_count: int
    skipped_count: int = Field(0, description="Already categorized feedback skipped")
    failed_count: int = Field(0, description="Failed to categorize (API errors)")
    
    distribution: CategoryDistribution
    
    # Categorization details
    categorizations: List[FeedbackCategorization] = Field(
        default_factory=list,
        description="Individual categorization results"
    )
    
    # Time tracking
    analysis_started_at: datetime
    analysis_completed_at: datetime
    duration_seconds: float


class ThemeExtraction(BaseModel):
    """
    Extracted themes from feedback for deeper insights.
    
    Uses NLP techniques to identify common accessibility topics.
    """
    theme: str
    frequency: int
    sentiment: FeedbackSentiment
    example_feedback: List[str] = Field(
        default_factory=list,
        max_length=3,
        description="Sample feedback mentioning this theme"
    )
