"""
Pydantic models for zone-related operations.

Zones represent the hierarchical spatial organization of event venues.
They form a tree structure: VENUE → BUILDING → FLOOR → ROOM → AREA.
Example: "Stadium" → "Main Stand" → "Level 2" → "Section A"
"""

from pydantic import BaseModel, Field, validator
from typing import Optional, List
from datetime import datetime
from app.utils.enums import ZoneType


class ZoneBase(BaseModel):
    """Base zone model with common fields."""
    
    name: str = Field(
        ...,
        min_length=1,
        max_length=200,
        description="Zone name (e.g., 'Main Conference Hall')"
    )
    description: Optional[str] = Field(
        None,
        max_length=1000,
        description="Zone description"
    )
    zone_type: ZoneType = Field(
        ...,
        description="Zone type in hierarchy (VENUE, BUILDING, FLOOR, ROOM, AREA)"
    )
    display_order: int = Field(
        default=0,
        ge=0,
        description="Display order for sorting (0 = first)"
    )
    
    class Config:
        from_attributes = True


class ZoneCreate(ZoneBase):
    """
    Schema for creating a new zone.
    
    When creating a zone, you must specify the parent zone (unless it's
    a root VENUE zone). This establishes the hierarchical relationship.
    """
    
    parent_zone_id: Optional[str] = Field(
        None,
        description="Parent zone UUID (None for root zones)"
    )
    
    @validator("parent_zone_id")
    def validate_parent_for_non_venue(cls, v, values):
        """
        Ensure non-VENUE zones have a parent.
        
        Business rule: Only VENUE type zones can be root (no parent).
        All other types must have a parent to maintain hierarchy.
        """
        zone_type = values.get("zone_type")
        
        if zone_type and zone_type != ZoneType.VENUE and not v:
            raise ValueError(
                f"{zone_type.value} zones must have a parent_zone_id"
            )
        
        return v


class ZoneUpdate(BaseModel):
    """
    Schema for updating a zone.
    
    All fields are optional. You can update specific attributes without
    affecting others.
    """
    
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    description: Optional[str] = Field(None, max_length=1000)
    zone_type: Optional[ZoneType] = None
    parent_zone_id: Optional[str] = None
    display_order: Optional[int] = Field(None, ge=0)


class ZoneResponse(ZoneBase):
    """Schema for zone data returned to clients."""
    
    id: str = Field(..., description="Zone UUID")
    event_id: str = Field(..., description="Parent event UUID")
    parent_zone_id: Optional[str] = Field(
        None,
        description="Parent zone UUID (None for root zones)"
    )
    created_at: datetime
    updated_at: datetime


class ZoneWithChildren(ZoneResponse):
    """
    Zone response with nested children.
    
    Used for tree representations where we want to show the entire
    hierarchy in a single response. Each zone contains its children,
    which contain their children, etc.
    """
    
    children: List["ZoneWithChildren"] = Field(
        default=[],
        description="Child zones (recursive)"
    )
    
    class Config:
        from_attributes = True


# Enable forward reference for recursive model
ZoneWithChildren.model_rebuild()


class ZoneTreeResponse(BaseModel):
    """
    Response for zone tree endpoint.
    
    Returns the entire zone hierarchy as a tree structure, making it
    easy for frontends to render hierarchical UIs.
    """
    
    event_id: str = Field(..., description="Event UUID")
    zones: List[ZoneWithChildren] = Field(
        ...,
        description="Root zones with nested children"
    )
    total_zones: int = Field(..., description="Total number of zones in tree")


class ZoneReorderRequest(BaseModel):
    """
    Schema for reordering zones.
    
    Accepts a list of zone IDs in the desired order. The API will update
    the display_order field for each zone to match the new sequence.
    """
    
    zone_ids: List[str] = Field(
        ...,
        min_length=1,
        description="List of zone UUIDs in desired order"
    )
    
    @validator("zone_ids")
    def validate_no_duplicates(cls, v):
        """Ensure no duplicate zone IDs in reorder request."""
        if len(v) != len(set(v)):
            raise ValueError("zone_ids must not contain duplicates")
        return v
