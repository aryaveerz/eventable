"""
Pydantic models for accessibility requirements.

Requirements are the core of EventAble's accessibility verification system.
They represent specific accessibility features that need to be checked
(e.g., "Does this entrance have a wheelchair ramp?").

The 4-pillar framework organizes requirements into logical categories
based on the type of accessibility they address.
"""

from pydantic import BaseModel, Field, validator
from typing import Optional, Dict, Any
from datetime import datetime
from app.utils.enums import (
    AccessibilityPillar,
    RequirementCriticality,
    RequirementStatus,
)


class RequirementBase(BaseModel):
    """
    Base requirement model with common fields.
    
    Requirements follow a structured format:
    - Pillar: Which category (VENUE, COMMUNICATION, SEATING, FACILITIES)
    - Type: Specific feature (wheelchair_ramp, braille_signage, etc.)
    - Target Value: Expected state (true/false, count, etc.)
    - Criticality: How important (REQUIRED, IMPORTANT, RECOMMENDED)
    """
    
    pillar: AccessibilityPillar = Field(
        ...,
        description="Accessibility pillar category"
    )
    requirement_type: str = Field(
        ...,
        min_length=1,
        max_length=100,
        description="Specific requirement type (e.g., wheelchair_ramp)"
    )
    target_value: Dict[str, Any] = Field(
        ...,
        description="Expected value as JSON (e.g., {'type': 'boolean', 'value': true})"
    )
    criticality: RequirementCriticality = Field(
        ...,
        description="Importance level for accessibility compliance"
    )
    
    @validator("target_value")
    def validate_target_value_structure(cls, v):
        """
        Ensure target_value has correct structure.
        
        Valid formats:
        - Boolean: {"type": "boolean", "value": true}
        - Number: {"type": "number", "value": 5}
        
        This standardization makes it easy to validate checks later.
        """
        if not isinstance(v, dict):
            raise ValueError("target_value must be a dictionary")
        
        if "type" not in v or "value" not in v:
            raise ValueError("target_value must have 'type' and 'value' keys")
        
        allowed_types = ["boolean", "number"]
        if v["type"] not in allowed_types:
            raise ValueError(f"target_value type must be one of: {allowed_types}")
        
        # Validate value matches type
        if v["type"] == "boolean" and not isinstance(v["value"], bool):
            raise ValueError("For type 'boolean', value must be true or false")
        
        if v["type"] == "number" and not isinstance(v["value"], (int, float)):
            raise ValueError("For type 'number', value must be a number")
        
        return v
    
    class Config:
        from_attributes = True


class RequirementCreate(RequirementBase):
    """
    Schema for creating a new requirement.
    
    When creating a requirement, you must specify which zone it applies to.
    Status defaults to PENDING (set by service layer).
    """
    
    zone_id: str = Field(
        ...,
        description="Zone UUID where this requirement applies"
    )


class RequirementUpdate(BaseModel):
    """
    Schema for updating a requirement.
    
    All fields optional for PATCH semantics. Typically used to update
    target_value or criticality as event plans evolve.
    """
    
    requirement_type: Optional[str] = Field(None, min_length=1, max_length=100)
    target_value: Optional[Dict[str, Any]] = None
    criticality: Optional[RequirementCriticality] = None
    status: Optional[RequirementStatus] = None
    
    @validator("target_value")
    def validate_target_value_if_provided(cls, v):
        """Validate target_value structure if updating."""
        if v is None:
            return v
        
        if not isinstance(v, dict):
            raise ValueError("target_value must be a dictionary")
        
        if "type" not in v or "value" not in v:
            raise ValueError("target_value must have 'type' and 'value' keys")
        
        return v


class RequirementResponse(RequirementBase):
    """Schema for requirement data returned to clients."""
    
    id: str = Field(..., description="Requirement UUID")
    event_id: str = Field(..., description="Parent event UUID")
    zone_id: str = Field(..., description="Zone where requirement applies")
    status: RequirementStatus = Field(..., description="Current verification status")
    created_at: datetime
    updated_at: datetime


class RequirementWithDetails(RequirementResponse):
    """
    Extended requirement response with related data.
    
    Includes zone name and assignment information for richer API responses.
    Used in dashboards and detailed views.
    """
    
    zone_name: Optional[str] = Field(None, description="Name of the zone")
    assigned_to: Optional[str] = Field(
        None,
        description="Volunteer ID if assigned"
    )
    assigned_volunteer_name: Optional[str] = Field(
        None,
        description="Volunteer full name if assigned"
    )
    assignment_status: Optional[str] = Field(
        None,
        description="Assignment status (ASSIGNED, IN_PROGRESS, COMPLETED)"
    )


class RequirementSummary(BaseModel):
    """
    Summary statistics for requirements.
    
    Used for dashboards and analytics to show overview of event accessibility
    status across all pillars.
    """
    
    total: int = Field(..., description="Total requirements")
    pending: int = Field(..., description="Not yet checked")
    in_progress: int = Field(..., description="Currently being verified")
    verified: int = Field(..., description="Passed checks")
    failed: int = Field(..., description="Failed checks")
    not_applicable: int = Field(..., description="Marked as N/A")
    
    by_pillar: Dict[str, int] = Field(
        ...,
        description="Count breakdown by pillar"
    )
    by_criticality: Dict[str, int] = Field(
        ...,
        description="Count breakdown by criticality"
    )


# Supported requirement types by pillar (for validation and documentation)
REQUIREMENT_TYPES = {
    "VENUE": [
        "wheelchair_ramp",
        "accessible_entrance",
        "accessible_parking_spaces",
        "elevator_available",
        "accessible_pathways",
        "level_entrance",
    ],
    "COMMUNICATION": [
        "braille_signage",
        "audio_announcements",
        "sign_language_interpreter",
        "accessible_website",
        "large_print_materials",
        "visual_alerts",
    ],
    "SEATING": [
        "wheelchair_spaces",
        "companion_seating",
        "aisle_width",
        "transfer_seating",
        "accessible_rows",
    ],
    "FACILITIES": [
        "accessible_restroom",
        "wheelchair_accessible_fountain",
        "accessible_concessions",
        "changing_places_facility",
        "sensory_room",
    ],
}


def validate_requirement_type(pillar: str, req_type: str) -> bool:
    """
    Validate that requirement type matches pillar.
    
    This ensures data integrity - you can't have a wheelchair_ramp
    requirement under COMMUNICATION pillar, for example.
    
    Args:
        pillar: Pillar name (VENUE, COMMUNICATION, etc.)
        req_type: Requirement type to validate
    
    Returns:
        True if valid, False otherwise
    """
    return req_type in REQUIREMENT_TYPES.get(pillar, [])


def get_requirement_types_for_pillar(pillar: str) -> list[str]:
    """
    Get all valid requirement types for a pillar.
    
    Useful for frontend dropdowns and validation.
    
    Args:
        pillar: Pillar name
    
    Returns:
        List of requirement type names
    """
    return REQUIREMENT_TYPES.get(pillar, [])
