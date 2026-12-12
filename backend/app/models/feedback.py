"""
Feedback Models

Schemas for public attendee feedback submission and management.

Feedback allows attendees to share their accessibility experience at events.
This is anonymous by default but attendees can optionally provide their details.
"""

from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, EmailStr, field_validator, model_validator
from app.utils.enums import AccessibilityPillar


class FeedbackBase(BaseModel):
    """Base feedback fields shared across schemas."""
    attendee_name: Optional[str] = Field(
        None,
        max_length=200,
        description="Optional name of the attendee providing feedback"
    )
    attendee_email: Optional[EmailStr] = Field(
        None,
        description="Optional email of the attendee (for follow-up)"
    )
    rating: int = Field(
        ...,
        ge=1,
        le=5,
        description="Overall accessibility rating from 1 (poor) to 5 (excellent)"
    )
    comment: str = Field(
        ...,
        min_length=10,
        max_length=2000,
        description="Detailed feedback comment (required, 10-2000 characters)"
    )


class FeedbackCreate(FeedbackBase):
    """
    Schema for creating new feedback.
    
    Used when attendees submit feedback via the public API.
    No authentication required - this enables anonymous feedback.
    
    Business Rules:
    - Rating is required (1-5 stars)
    - Comment is required (minimum 10 characters for meaningful feedback)
    - Name and email are optional (supports anonymous feedback)
    """
    
    @field_validator('comment')
    @classmethod
    def sanitize_comment(cls, v: str) -> str:
        """
        Sanitize comment to prevent XSS attacks.
        
        Remove HTML tags and potentially dangerous characters.
        This is important since feedback is displayed in admin dashboards.
        """
        import re
        # Remove HTML tags
        clean_text = re.sub(r'<[^>]+>', '', v)
        # Remove extra whitespace
        clean_text = ' '.join(clean_text.split())
        return clean_text


class FeedbackResponse(FeedbackBase):
    """
    Schema for feedback responses.
    
    Returned when listing feedback or after submission.
    Includes database-generated fields.
    """
    id: str
    event_id: str
    submitted_at: datetime
    
    # AI analysis fields (populated by Phase 5)
    ai_category: Optional[str] = None
    ai_sentiment: Optional[str] = None
    ai_confidence: Optional[float] = None

    @model_validator(mode="before")
    @classmethod
    def map_created_at_to_submitted_at(cls, values):
        if isinstance(values, dict) and "submitted_at" not in values and "created_at" in values:
            return {**values, "submitted_at": values["created_at"]}
        return values
    
    class Config:
        from_attributes = True


class FeedbackWithAnalysis(FeedbackResponse):
    """
    Extended feedback response with AI analysis details.
    
    Used in Phase 5 when displaying categorized and analyzed feedback.
    Includes pillar categorization and sentiment analysis from Gemini AI.
    """
    # Pillar categorization (e.g., "VENUE", "COMMUNICATION")
    pillar_category: Optional[AccessibilityPillar] = Field(
        None,
        description="AI-determined pillar category for this feedback"
    )
    
    # Sentiment analysis
    sentiment: Optional[str] = Field(
        None,
        description="Sentiment: POSITIVE, NEUTRAL, or NEGATIVE"
    )
    
    # Confidence score (0.0 to 1.0)
    confidence: Optional[float] = Field(
        None,
        ge=0.0,
        le=1.0,
        description="AI confidence score for categorization"
    )
    
    # Key themes extracted by AI
    themes: Optional[list[str]] = Field(
        default_factory=list,
        description="Key themes identified in the feedback"
    )


class FeedbackSummary(BaseModel):
    """
    Aggregate feedback statistics for an event.
    
    Used in dashboards to show overall feedback trends.
    """
    total_feedback: int
    average_rating: float
    rating_distribution: dict[int, int]  # e.g., {1: 2, 2: 5, 3: 10, 4: 20, 5: 15}
    
    # Sentiment breakdown (from AI analysis in Phase 5)
    positive_count: int = 0
    neutral_count: int = 0
    negative_count: int = 0
    
    # Category breakdown (from AI analysis in Phase 5)
    by_pillar: dict[str, int] = Field(
        default_factory=dict,
        description="Feedback count by accessibility pillar"
    )
    
    # Recent feedback samples (most recent 5)
    recent_feedback: list[FeedbackResponse] = Field(
        default_factory=list,
        description="Sample of recent feedback for quick preview"
    )
