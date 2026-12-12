"""
Public API Models

Schemas for public-facing event information (no authentication required).

These models expose a filtered view of events suitable for public consumption.
Sensitive data like internal IDs, organization details, and unpublished
information is excluded.
"""

from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field
from app.utils.enums import EventStatus


class PublicEventResponse(BaseModel):
    """
    Public event summary for event listings.
    
    Used in public event discovery (no auth required).
    Shows only published events with accessibility information.
    
    Business Rules:
    - Only events with status=PUBLISHED are shown
    - Sensitive fields (organization_id, created_by) are excluded
    - Accessibility score is prominently displayed
    """
    id: str
    title: str
    description: Optional[str]
    start_date: datetime
    end_date: datetime
    location: str
    state: Optional[str] = None
    poster_url: Optional[str] = None
    terms_and_conditions: Optional[str] = None
    accept_reviews: bool = True
    map_url: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    timezone: str
    
    # Accessibility metrics (computed)
    accessibility_score: int = Field(
        ...,
        ge=0,
        le=100,
        description="Overall accessibility score (0-100%) based on verified requirements"
    )
    total_requirements: int = Field(
        ...,
        ge=0,
        description="Total number of accessibility requirements"
    )
    verified_requirements: int = Field(
        ...,
        ge=0,
        description="Number of verified requirements"
    )
    
    class Config:
        from_attributes = True


class PillarScore(BaseModel):
    """
    Accessibility score for a single pillar.
    
    Shows completion percentage for one accessibility area.
    """
    pillar: str = Field(..., description="Pillar name (VENUE, COMMUNICATION, etc.)")
    score: int = Field(..., ge=0, le=100, description="Score percentage (0-100)")
    total_requirements: int = Field(..., ge=0, description="Total requirements in this pillar")
    verified_requirements: int = Field(..., ge=0, description="Verified requirements in this pillar")


class PublicZoneInfo(BaseModel):
    """
    Simplified zone information for public view.
    
    Excludes internal IDs and hierarchy details.
    """
    name: str
    zone_type: str
    description: Optional[str]


class PublicRequirementInfo(BaseModel):
    """
    Simplified requirement information for public view.
    
    Shows what accessibility features are available without
    exposing internal tracking details.
    """
    pillar: str
    requirement_type: str
    status: str
    zone_name: str


class PublicEventDetail(PublicEventResponse):
    """
    Detailed public event information.
    
    Used when viewing a specific event's accessibility details.
    Includes zones, requirements, and pillar-specific scores.
    
    This gives attendees a comprehensive view of the event's
    accessibility features before attending.
    """
    # Pillar-specific scores
    pillar_scores: dict[str, PillarScore] = Field(
        default_factory=dict,
        description="Accessibility scores broken down by pillar"
    )
    
    # Simplified zone information
    zones: list[PublicZoneInfo] = Field(
        default_factory=list,
        description="Event zones with accessibility features"
    )
    
    # Simplified requirement information
    requirements: list[PublicRequirementInfo] = Field(
        default_factory=list,
        description="Accessibility requirements and their status"
    )
    
    # Feedback statistics (if available)
    average_rating: Optional[float] = Field(
        None,
        ge=1.0,
        le=5.0,
        description="Average feedback rating from attendees"
    )
    total_feedback: int = Field(
        default=0,
        ge=0,
        description="Number of feedback submissions"
    )


class AccessibilityStats(BaseModel):
    """
    Standalone accessibility statistics.
    
    Can be used to show just the stats without full event details.
    Useful for dashboards and comparison views.
    """
    event_id: str
    event_title: str
    
    # Overall metrics
    accessibility_score: int = Field(..., ge=0, le=100)
    total_requirements: int
    verified_requirements: int
    failed_requirements: int
    pending_requirements: int
    
    # Pillar breakdown
    pillar_scores: dict[str, int] = Field(
        default_factory=dict,
        description="Score by pillar (0-100)"
    )
    
    # Completion percentage by pillar
    completion_by_pillar: dict[str, dict[str, int]] = Field(
        default_factory=dict,
        description="Detailed counts by pillar {pillar: {total: X, verified: Y}}"
    )
    
    # Last updated
    last_updated: datetime = Field(
        default_factory=datetime.utcnow,
        description="When stats were last calculated"
    )
