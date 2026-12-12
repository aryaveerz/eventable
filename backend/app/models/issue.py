"""
Pydantic models for accessibility issues.

Issues are automatically created when verifications result in FAIL or PARTIAL.
They track problems that need to be addressed before the event, with severity
levels to prioritize remediation efforts.
"""

from pydantic import BaseModel, Field, validator
from typing import Optional
from datetime import datetime
from app.utils.enums import IssueSeverity, IssueStatus


class IssueBase(BaseModel):
    """
    Base issue model with common fields.
    
    Issues represent accessibility problems that require attention.
    They're created automatically from verification failures and
    track the resolution process.
    """
    
    description: str = Field(
        ...,
        min_length=10,
        max_length=2000,
        description="Problem description"
    )
    severity: IssueSeverity = Field(
        ...,
        description="Issue severity (CRITICAL, HIGH, MEDIUM, LOW)"
    )
    
    class Config:
        from_attributes = True


class IssueCreate(IssueBase):
    """
    Schema for creating a new issue.
    
    Usually created automatically by the system when a verification
    results in FAIL or PARTIAL. Can also be created manually by admins.
    """
    
    verification_id: str = Field(..., description="Verification that identified this issue")
    requirement_id: str = Field(..., description="Requirement that failed")


class IssueUpdate(BaseModel):
    """
    Schema for updating an issue.
    
    Admins use this to update resolution status as work progresses.
    """
    
    description: Optional[str] = Field(None, min_length=10, max_length=2000)
    severity: Optional[IssueSeverity] = None
    status: Optional[IssueStatus] = None


class IssueResponse(IssueBase):
    """Standard issue response with all fields."""
    
    id: str = Field(..., description="Issue UUID")
    verification_id: str = Field(..., description="Source verification UUID")
    requirement_id: str = Field(..., description="Related requirement UUID")
    status: IssueStatus = Field(..., description="Resolution status")
    created_at: datetime
    updated_at: datetime


class IssueWithDetails(IssueResponse):
    """
    Extended issue response with full context.
    
    Includes requirement, zone, event, and verification details
    for comprehensive issue tracking dashboards.
    """
    
    # Requirement details
    requirement_pillar: str = Field(..., description="Accessibility pillar")
    requirement_type: str = Field(..., description="Requirement type")
    requirement_criticality: str = Field(..., description="Requirement criticality")
    
    # Zone details
    zone_id: str = Field(..., description="Zone UUID")
    zone_name: str = Field(..., description="Zone name")
    zone_type: str = Field(..., description="Zone type")
    
    # Event details
    event_id: str = Field(..., description="Event UUID")
    event_title: str = Field(..., description="Event name")
    event_start_date: datetime = Field(..., description="Event start date")
    
    # Verification details
    verification_result: str = Field(..., description="FAIL or PARTIAL")
    verification_notes: str = Field(..., description="Volunteer's notes")
    verification_photo_url: Optional[str] = Field(None, description="Photo evidence")
    verified_by_name: str = Field(..., description="Volunteer who found issue")
    verified_at: datetime = Field(..., description="When issue was identified")


class IssueSummary(BaseModel):
    """
    Summary statistics for issues.
    
    Used in admin dashboards to track remediation progress
    and identify critical problems requiring immediate attention.
    """
    
    total_issues: int = Field(..., description="Total issues")
    open: int = Field(..., description="Not yet addressed")
    in_progress: int = Field(..., description="Being worked on")
    resolved: int = Field(..., description="Fixed")
    closed: int = Field(..., description="Closed (resolved or won't fix)")
    
    by_severity: dict[str, int] = Field(
        ...,
        description="Count by severity level"
    )
    
    by_pillar: dict[str, int] = Field(
        ...,
        description="Count by accessibility pillar"
    )
    
    critical_open: int = Field(
        ...,
        description="CRITICAL issues still open (requires immediate attention)"
    )
    
    resolution_rate: float = Field(
        ...,
        ge=0,
        le=100,
        description="Percentage of issues resolved (0-100)"
    )


def auto_determine_severity(
    verification_result: str,
    requirement_criticality: str
) -> IssueSeverity:
    """
    Automatically determine issue severity based on verification result
    and requirement criticality.
    
    Business Logic:
    - FAIL + REQUIRED → CRITICAL or HIGH
    - FAIL + IMPORTANT → HIGH
    - FAIL + RECOMMENDED → MEDIUM
    - PARTIAL → One level lower than FAIL
    
    Args:
        verification_result: FAIL or PARTIAL
        requirement_criticality: REQUIRED, IMPORTANT, or RECOMMENDED
    
    Returns:
        IssueSeverity enum value
    """
    # FAIL results are more severe
    if verification_result == "FAIL":
        if requirement_criticality == "REQUIRED":
            return IssueSeverity.CRITICAL
        elif requirement_criticality == "IMPORTANT":
            return IssueSeverity.HIGH
        else:  # RECOMMENDED
            return IssueSeverity.MEDIUM
    
    # PARTIAL results are one level lower
    else:  # PARTIAL
        if requirement_criticality == "REQUIRED":
            return IssueSeverity.HIGH
        elif requirement_criticality == "IMPORTANT":
            return IssueSeverity.MEDIUM
        else:  # RECOMMENDED
            return IssueSeverity.LOW
