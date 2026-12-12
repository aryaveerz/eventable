"""
Pydantic models for accessibility verifications.

Verifications represent the results of volunteer checks. When a volunteer
completes their assigned task, they submit a verification with a result
(PASS, FAIL, PARTIAL, NOT_APPLICABLE), optional notes, and optional photo evidence.
"""

from pydantic import BaseModel, Field, validator
from typing import Optional
from datetime import datetime
from app.utils.enums import VerificationResult


class VerificationBase(BaseModel):
    """
    Base verification model with common fields.
    
    Verifications are the culmination of the volunteer workflow.
    They represent the actual accessibility check results that
    determine if requirements are met.
    """
    
    result: VerificationResult = Field(
        ...,
        description="Verification result (PASS, FAIL, PARTIAL, NOT_APPLICABLE)"
    )
    notes: Optional[str] = Field(
        None,
        max_length=2000,
        description="Volunteer's observations and comments"
    )
    photo_url: Optional[str] = Field(
        None,
        description="URL to uploaded photo evidence (Supabase Storage)"
    )
    
    @validator("notes")
    def validate_notes_required_for_fail_partial(cls, v, values):
        """
        Require notes for FAIL and PARTIAL results.
        
        When a requirement isn't fully met, we need context about why.
        This helps admins understand what needs to be fixed.
        """
        result = values.get("result")
        
        if result in [VerificationResult.FAIL, VerificationResult.PARTIAL]:
            if not v or len(v.strip()) < 10:
                raise ValueError(
                    f"Notes are required for {result.value} results (minimum 10 characters)"
                )
        
        return v
    
    class Config:
        from_attributes = True


class VerificationCreate(VerificationBase):
    """
    Schema for creating a new verification.
    
    When submitting a verification, the assignment_id comes from the URL,
    so we only need the result, notes, and optional photo_url.
    """
    pass


class VerificationResponse(VerificationBase):
    """Standard verification response with all fields."""
    
    id: str = Field(..., description="Verification UUID")
    assignment_id: str = Field(..., description="Assignment UUID")
    volunteer_id: str = Field(..., description="Volunteer who performed check")
    verified_at: datetime = Field(..., description="When verification was submitted")
    created_at: datetime


class VerificationWithDetails(VerificationResponse):
    """
    Extended verification response with related context.
    
    Includes requirement, zone, and event information for
    comprehensive verification history views.
    """
    
    # Requirement details
    requirement_id: str = Field(..., description="Requirement UUID")
    requirement_pillar: str = Field(..., description="Accessibility pillar")
    requirement_type: str = Field(..., description="Requirement type")
    requirement_target_value: dict = Field(..., description="Expected value")
    
    # Zone details
    zone_id: str = Field(..., description="Zone UUID")
    zone_name: str = Field(..., description="Zone name")
    
    # Event details
    event_id: str = Field(..., description="Event UUID")
    event_title: str = Field(..., description="Event name")
    
    # Volunteer details
    volunteer_name: str = Field(..., description="Volunteer full name")
    
    # Issue details (if created)
    issue_id: Optional[str] = Field(None, description="Issue UUID if FAIL/PARTIAL")
    issue_severity: Optional[str] = Field(None, description="Issue severity level")
    issue_status: Optional[str] = Field(None, description="Issue resolution status")


class VerificationHistory(BaseModel):
    """
    Verification history for a requirement.
    
    Shows all past checks for transparency and audit trail.
    Multiple volunteers may check the same requirement over time.
    """
    
    requirement_id: str = Field(..., description="Requirement UUID")
    requirement_pillar: str
    requirement_type: str
    
    verifications: list[VerificationResponse] = Field(
        default=[],
        description="All verifications for this requirement (newest first)"
    )
    
    total_verifications: int = Field(..., description="Total number of checks")
    latest_result: Optional[VerificationResult] = Field(
        None,
        description="Most recent verification result"
    )


class PhotoUploadResponse(BaseModel):
    """
    Response for photo upload operation.
    
    Returns the public URL to the uploaded photo in Supabase Storage.
    This URL is then included when creating the verification.
    """
    
    file_name: str = Field(..., description="Name of uploaded file")
    file_size: int = Field(..., description="File size in bytes")
    photo_url: str = Field(..., description="Public URL to access the photo")
    uploaded_at: datetime = Field(..., description="Upload timestamp")


class VerificationSummary(BaseModel):
    """
    Summary statistics for verifications.
    
    Used in admin dashboards to show verification progress
    and identify problem areas.
    """
    
    total_verifications: int = Field(..., description="Total checks submitted")
    pass_count: int = Field(..., description="Requirements fully met")
    fail_count: int = Field(..., description="Requirements not met")
    partial_count: int = Field(..., description="Requirements partially met")
    not_applicable_count: int = Field(..., description="Requirements N/A")
    
    by_pillar: dict[str, dict[str, int]] = Field(
        ...,
        description="Results breakdown by pillar"
    )
    
    pass_rate: float = Field(
        ...,
        ge=0,
        le=100,
        description="Percentage of PASS results (0-100)"
    )
