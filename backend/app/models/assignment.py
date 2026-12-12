"""
Pydantic models for volunteer assignments.

Assignments represent the assignment of an accessibility requirement
to a specific volunteer for verification. They track the lifecycle
from assignment through completion.
"""

from pydantic import BaseModel, Field, validator
from typing import Optional
from datetime import datetime
from app.utils.enums import AssignmentStatus


class AssignmentBase(BaseModel):
    """Base assignment model with common fields."""
    
    class Config:
        from_attributes = True


class AssignmentCreate(BaseModel):
    """
    Schema for creating a new assignment.
    
    When assigning a requirement to a volunteer, only the volunteer_id
    is needed. The requirement_id comes from the URL path, and status
    defaults to ASSIGNED.
    """
    
    volunteer_id: str = Field(
        ...,
        description="UUID of volunteer to assign this requirement to"
    )


class AssignmentUpdateStatus(BaseModel):
    """
    Schema for updating assignment status.
    
    Volunteers use this to update their progress:
    - ASSIGNED → IN_PROGRESS (when they start)
    - IN_PROGRESS → COMPLETED (when verification is submitted)
    """
    
    status: AssignmentStatus = Field(
        ...,
        description="New assignment status"
    )
    
    @validator("status")
    def validate_status_transition(cls, v):
        """
        Validate allowed status transitions.
        
        Valid transitions:
        - ASSIGNED → IN_PROGRESS
        - IN_PROGRESS → COMPLETED
        - Any status → CANCELLED (admin override)
        
        Note: We'll enforce this more strictly in the service layer
        where we have access to the current status.
        """
        allowed_statuses = [
            AssignmentStatus.IN_PROGRESS,
            AssignmentStatus.COMPLETED,
            AssignmentStatus.CANCELLED,
        ]
        
        if v not in allowed_statuses:
            raise ValueError(
                f"Invalid status. Allowed: {[s.value for s in allowed_statuses]}"
            )
        
        return v


class AssignmentResponse(AssignmentBase):
    """Standard assignment response with all fields."""
    
    id: str = Field(..., description="Assignment UUID")
    requirement_id: str = Field(..., description="Requirement UUID")
    volunteer_id: str = Field(..., description="Volunteer UUID")
    status: AssignmentStatus = Field(..., description="Current status")
    assigned_at: datetime = Field(..., description="When assignment was made")
    completed_at: Optional[datetime] = Field(
        None,
        description="When assignment was completed (null if not completed)"
    )
    created_at: datetime
    updated_at: datetime


class AssignmentWithDetails(AssignmentResponse):
    """
    Extended assignment response with related data.
    
    Includes requirement details, zone information, and event context.
    This is what volunteers see in their "My Tasks" dashboard.
    """
    
    # Requirement details
    requirement_pillar: str = Field(..., description="Accessibility pillar")
    requirement_type: str = Field(..., description="Requirement type")
    requirement_target_value: dict = Field(..., description="Expected value")
    requirement_criticality: str = Field(..., description="Importance level")
    requirement_status: str = Field(..., description="Verification status")
    
    # Zone details
    zone_id: str = Field(..., description="Zone UUID")
    zone_name: str = Field(..., description="Zone name")
    zone_type: str = Field(..., description="Zone type")
    
    # Event details
    event_id: str = Field(..., description="Event UUID")
    event_title: str = Field(..., description="Event name")
    event_start_date: datetime = Field(..., description="Event start date")
    event_location: str = Field(..., description="Event venue")
    
    # Volunteer details (for admin view)
    volunteer_name: Optional[str] = Field(None, description="Volunteer full name")
    volunteer_email: Optional[str] = Field(None, description="Volunteer email")


class MyTasksResponse(BaseModel):
    """
    Response for volunteer's task dashboard.
    
    Groups assignments by status for easy filtering in UI.
    """
    
    assigned: list[AssignmentWithDetails] = Field(
        default=[],
        description="Tasks assigned but not started"
    )
    in_progress: list[AssignmentWithDetails] = Field(
        default=[],
        description="Tasks currently being worked on"
    )
    completed: list[AssignmentWithDetails] = Field(
        default=[],
        description="Tasks completed"
    )
    
    total_tasks: int = Field(..., description="Total number of tasks")
    pending_tasks: int = Field(..., description="Tasks needing attention")


class AssignmentSummary(BaseModel):
    """
    Summary statistics for assignments.
    
    Used by admins to track volunteer progress across an event.
    """
    
    total_assignments: int = Field(..., description="Total assignments")
    assigned: int = Field(..., description="Not yet started")
    in_progress: int = Field(..., description="Currently being worked on")
    completed: int = Field(..., description="Completed")
    cancelled: int = Field(..., description="Cancelled")
    
    by_volunteer: dict[str, int] = Field(
        default={},
        description="Assignment count per volunteer"
    )
    completion_rate: float = Field(
        ...,
        ge=0,
        le=100,
        description="Percentage of assignments completed"
    )
