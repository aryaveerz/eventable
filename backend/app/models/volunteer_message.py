"""Pydantic models for direct organizer-to-volunteer instructions."""

from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, Field


MessagePriority = Literal["NORMAL", "URGENT"]
MessageStatus = Literal["UNREAD", "ACKNOWLEDGED", "DONE"]


class VolunteerMessageCreate(BaseModel):
    """Admin payload to send a direct instruction to a volunteer."""

    volunteer_id: str = Field(..., description="Target volunteer UUID")
    zone_label: Optional[str] = Field(
        None,
        max_length=150,
        description="Optional zone or gate post (e.g., Main Entrance)",
    )
    priority: MessagePriority = Field(default="NORMAL")
    message: str = Field(..., min_length=2, max_length=1000)


class VolunteerMessageStatusUpdate(BaseModel):
    """Volunteer payload to acknowledge, reply to, or complete an instruction."""

    status: Literal["ACKNOWLEDGED", "DONE"]
    volunteer_reply: Optional[str] = Field(
        None,
        max_length=1000,
        description="Optional reply message from the volunteer back to the admin",
    )


class VolunteerMessageResponse(BaseModel):
    """Direct instruction record returned to admins and volunteers."""

    id: str
    event_id: str
    event_title: Optional[str] = None
    organization_id: str
    sender_id: str
    volunteer_id: str
    volunteer_name: Optional[str] = None
    volunteer_email: Optional[str] = None
    zone_label: Optional[str] = None
    priority: MessagePriority
    message: str
    volunteer_reply: Optional[str] = None
    status: MessageStatus
    created_at: datetime
    updated_at: datetime
