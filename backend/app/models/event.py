"""
Pydantic models for event-related operations.

Events are the core entity in EventAble. Each event represents a physical
gathering (conference, concert, etc.) that needs accessibility verification.
Events go through a lifecycle: DRAFT → PUBLISHED → COMPLETED/CANCELLED.
"""

from pydantic import BaseModel, Field, validator
from typing import Optional
from datetime import datetime
from app.utils.enums import EventStatus


class EventBase(BaseModel):
    """
    Base event model with common fields.
    
    We use a base model to share common fields across Create/Update/Response
    models. This follows the DRY principle and makes changes easier.
    """
    
    title: str = Field(
        ...,
        min_length=3,
        max_length=200,
        description="Event name"
    )
    description: Optional[str] = Field(
        None,
        max_length=5000,
        description="Detailed event description"
    )
    start_date: datetime = Field(
        ...,
        description="Event start date and time (ISO 8601 format)"
    )
    end_date: datetime = Field(
        ...,
        description="Event end date and time (ISO 8601 format)"
    )
    location: str = Field(
        ...,
        min_length=3,
        max_length=500,
        description="Event venue address"
    )
    state: Optional[str] = Field(
        None,
        max_length=120,
        description="State or region where the event is held"
    )
    poster_url: Optional[str] = Field(
        None,
        description="Event poster image URL or data URI"
    )
    terms_and_conditions: Optional[str] = Field(
        None,
        max_length=10000,
        description="Event terms and conditions"
    )
    accept_reviews: bool = Field(
        default=True,
        description="Whether attendee reviews are enabled on the public event page"
    )
    map_url: Optional[str] = Field(
        None,
        max_length=1000,
        description="Google Maps URL for venue location"
    )
    latitude: Optional[float] = Field(None, ge=-90, le=90)
    longitude: Optional[float] = Field(None, ge=-180, le=180)
    timezone: str = Field(
        default="UTC",
        description="IANA timezone (e.g., 'America/New_York')"
    )
    
    @validator("end_date")
    def validate_end_date_after_start(cls, v, values):
        """
        Ensure event end date is after start date.
        
        This business rule prevents logical errors like events that end
        before they start. We validate at the Pydantic level for fast
        feedback, but also have a CHECK constraint in the database as
        a final safeguard.
        """
        if "start_date" in values and v < values["start_date"]:
            raise ValueError("end_date must be after start_date")
        return v
    
    class Config:
        from_attributes = True


class EventCreate(EventBase):
    """
    Schema for creating a new event.
    
    Events are always created in DRAFT status. Only admins can create events,
    and they're automatically associated with the admin's organization.
    """
    pass  # Inherits all fields from EventBase


class EventUpdate(BaseModel):
    """
    Schema for updating an event.
    
    All fields are optional to support PATCH semantics. Clients can update
    specific fields without sending the entire object. Only non-None fields
    are updated in the database.
    """
    
    title: Optional[str] = Field(None, min_length=3, max_length=200)
    description: Optional[str] = Field(None, max_length=5000)
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    location: Optional[str] = Field(None, min_length=3, max_length=500)
    state: Optional[str] = Field(None, max_length=120)
    poster_url: Optional[str] = None
    terms_and_conditions: Optional[str] = Field(None, max_length=10000)
    accept_reviews: Optional[bool] = None
    map_url: Optional[str] = Field(None, max_length=1000)
    latitude: Optional[float] = Field(None, ge=-90, le=90)
    longitude: Optional[float] = Field(None, ge=-180, le=180)
    timezone: Optional[str] = None
    
    @validator("end_date")
    def validate_end_date_after_start(cls, v, values):
        """Validate end_date if both dates are provided."""
        if "start_date" in values and values["start_date"] and v:
            if v < values["start_date"]:
                raise ValueError("end_date must be after start_date")
        return v


class EventResponse(EventBase):
    """
    Schema for event data returned to clients.
    
    Includes all base fields plus database-generated fields like id,
    status, and timestamps.
    """
    
    id: str = Field(..., description="Event UUID")
    organization_id: str = Field(..., description="Organization UUID")
    status: EventStatus = Field(..., description="Event lifecycle status")
    created_by: Optional[str] = Field(None, description="Creator user UUID")
    created_at: datetime = Field(..., description="Creation timestamp")
    updated_at: datetime = Field(..., description="Last update timestamp")


class EventWithStats(EventResponse):
    """
    Extended event response with accessibility statistics.
    
    Used for public API and dashboards where we want to show how much
    of the event has been verified. Computed fields are calculated from
    related requirements and verifications.
    """
    
    total_requirements: int = Field(
        default=0,
        description="Total number of accessibility requirements"
    )
    verified_requirements: int = Field(
        default=0,
        description="Number of requirements verified as PASS or PARTIAL"
    )
    accessibility_score: int = Field(
        default=0,
        ge=0,
        le=100,
        description="Overall accessibility score (0-100%)"
    )
    
    @validator("accessibility_score", always=True)
    def calculate_score(cls, v, values):
        """
        Calculate accessibility score from requirements.
        
        Score = (verified_requirements / total_requirements) * 100
        Returns 0 if no requirements exist yet.
        """
        total = values.get("total_requirements", 0)
        verified = values.get("verified_requirements", 0)
        
        if total == 0:
            return 0
        
        return int((verified / total) * 100)


class EventListResponse(BaseModel):
    """
    Schema for paginated event lists.
    
    Returns list of events with metadata for pagination.
    For Phase 1, we'll return all events without pagination,
    but this structure is ready for Phase 6 optimization.
    """
    
    events: list[EventResponse] = Field(..., description="List of events")
    total: int = Field(..., description="Total number of events")
    page: int = Field(default=1, description="Current page number")
    page_size: int = Field(default=50, description="Items per page")
