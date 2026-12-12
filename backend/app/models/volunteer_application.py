"""Pydantic models for event volunteer application forms and applicant review."""

from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, EmailStr, Field
from app.models.user import UserResponse


ApplicationStatus = Literal["PENDING", "SELECTED", "REJECTED"]


class VolunteerFormConfigUpdate(BaseModel):
    """Admin payload to open/close an event's volunteer application form and set its deadline."""

    is_open: bool = Field(..., description="Whether the volunteer application form is open")
    closes_at: Optional[datetime] = Field(
        None,
        description="Optional ISO 8601 deadline after which applications close automatically",
    )


class VolunteerFormStatusResponse(BaseModel):
    """Public and admin status of an event's volunteer application window."""

    event_id: str
    is_open: bool
    closes_at: Optional[datetime] = None
    is_accepting_applications: bool


class VolunteerApplicationCreate(BaseModel):
    """Public attendee submission to volunteer for a published event."""

    full_name: str = Field(..., min_length=2, max_length=200)
    email: EmailStr
    phone: Optional[str] = Field(None, max_length=40)
    availability_notes: Optional[str] = Field(None, max_length=2000)


class VolunteerApplicationResponse(BaseModel):
    """Volunteer application record returned to admins or upon submission."""

    id: str
    event_id: str
    organization_id: str
    full_name: str
    email: EmailStr
    phone: Optional[str] = None
    availability_notes: Optional[str] = None
    status: ApplicationStatus
    created_at: datetime
    updated_at: datetime


class VolunteerApplicationSelectRequest(BaseModel):
    """Admin payload to select a volunteer applicant and issue credentials."""

    password: str = Field(..., min_length=8, max_length=100)


class VolunteerApplicationSelectResponse(BaseModel):
    """Result of selecting a volunteer applicant and creating their account."""

    application: VolunteerApplicationResponse
    volunteer: UserResponse
