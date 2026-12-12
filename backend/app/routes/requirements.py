"""
Accessibility requirements API endpoints.

These endpoints handle CRUD operations for accessibility requirements
and provide summary statistics for dashboards.
"""

from fastapi import APIRouter, Depends, status, Query
from typing import List, Optional
from app.models.requirement import (
    RequirementCreate,
    RequirementUpdate,
    RequirementResponse,
    RequirementWithDetails,
    RequirementSummary,
    REQUIREMENT_TYPES,
)
from app.models.user import UserResponse
from app.services.requirement_service import RequirementService
from app.dependencies import get_current_admin, get_current_user
from app.utils.enums import AccessibilityPillar, RequirementStatus


router = APIRouter(tags=["Requirements"])


@router.post(
    "/events/{event_id}/requirements",
    response_model=RequirementResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create accessibility requirement",
)
async def create_requirement(
    event_id: str,
    requirement_data: RequirementCreate,
    admin: UserResponse = Depends(get_current_admin)
) -> RequirementResponse:
    """
    Create a new accessibility requirement for an event.
    
    **Authentication:** Required (Admin only)
    
    **4 Pillars of Accessibility:**
    - **VENUE**: Physical access (ramps, elevators, parking)
    - **COMMUNICATION**: Information access (signage, announcements)
    - **SEATING**: Seating arrangements (wheelchair spaces, companion seats)
    - **FACILITIES**: Amenities (restrooms, water fountains)
    
    **Requirement Types by Pillar:**
    
    *VENUE:* wheelchair_ramp, accessible_entrance, accessible_parking_spaces, 
    elevator_available, accessible_pathways, level_entrance
    
    *COMMUNICATION:* braille_signage, audio_announcements, sign_language_interpreter,
    accessible_website, large_print_materials, visual_alerts
    
    *SEATING:* wheelchair_spaces, companion_seating, aisle_width,
    transfer_seating, accessible_rows
    
    *FACILITIES:* accessible_restroom, wheelchair_accessible_fountain,
    accessible_concessions, changing_places_facility, sensory_room
    
    **Example Request:**
    ```json
    {
        "pillar": "VENUE",
        "requirement_type": "wheelchair_ramp",
        "target_value": {"type": "boolean", "value": true},
        "criticality": "REQUIRED",
        "zone_id": "zone-uuid-here"
    }
    ```
    
    **Target Value Formats:**
    - Boolean: `{"type": "boolean", "value": true}` - For yes/no checks
    - Number: `{"type": "number", "value": 5}` - For countable items
    
    **Criticality Levels:**
    - **REQUIRED**: Legal requirement or critical for accessibility
    - **IMPORTANT**: Best practice, strongly recommended
    - **RECOMMENDED**: Enhancement, nice to have
    
    **Business Rules:**
    - Requirement type must match pillar (validated automatically)
    - Zone must belong to the specified event
    - Initial status is always PENDING
    
    **Returns:**
    - 201 Created: Requirement created successfully
    - 400 Bad Request: Invalid pillar/type combination
    - 401 Unauthorized: Not authenticated
    - 403 Forbidden: Not an admin
    - 404 Not Found: Event or zone not found
    """
    return await RequirementService.create_requirement(event_id, requirement_data, admin)


@router.get(
    "/events/{event_id}/requirements",
    response_model=List[RequirementResponse],
    summary="List requirements for event",
)
async def list_requirements(
    event_id: str,
    pillar: Optional[AccessibilityPillar] = Query(None, description="Filter by pillar"),
    status_filter: Optional[RequirementStatus] = Query(None, alias="status", description="Filter by status"),
    zone_id: Optional[str] = Query(None, description="Filter by zone"),
    user: UserResponse = Depends(get_current_user)
) -> List[RequirementResponse]:
    """
    List all accessibility requirements for an event.
    
    **Authentication:** Required (Any role)
    
    **Filtering Options:**
    - `pillar`: Filter by accessibility pillar (VENUE, COMMUNICATION, SEATING, FACILITIES)
    - `status`: Filter by verification status (PENDING, IN_PROGRESS, VERIFIED, FAILED)
    - `zone_id`: Filter by specific zone
    
    **Example Queries:**
    ```
    GET /api/v1/events/{event_id}/requirements
    GET /api/v1/events/{event_id}/requirements?pillar=VENUE
    GET /api/v1/events/{event_id}/requirements?status=PENDING
    GET /api/v1/events/{event_id}/requirements?zone_id=zone-uuid
    ```
    
    **Ordering:**
    - Requirements ordered by criticality (REQUIRED first)
    - Then by creation date (oldest first)
    
    **Returns:**
    - 200 OK: List of requirements (may be empty)
    - 401 Unauthorized: Not authenticated
    - 404 Not Found: Event not found
    """
    return await RequirementService.list_requirements(
        event_id,
        user,
        pillar=pillar,
        status=status_filter,
        zone_id=zone_id
    )


@router.get(
    "/events/{event_id}/requirements/detailed",
    response_model=List[RequirementWithDetails],
    summary="List requirements with zone and assignment details",
)
async def list_requirements_detailed(
    event_id: str,
    pillar: Optional[AccessibilityPillar] = Query(None, description="Filter by pillar"),
    admin: UserResponse = Depends(get_current_admin)
) -> List[RequirementWithDetails]:
    """
    List requirements with enriched data (zone names, assignments).
    
    **Authentication:** Required (Admin only)
    
    **Use Case:** Admin dashboards showing full context
    
    **Includes:**
    - Zone name
    - Assigned volunteer (if any)
    - Assignment status
    
    **Example Response:**
    ```json
    [
        {
            "id": "req-uuid",
            "pillar": "VENUE",
            "requirement_type": "wheelchair_ramp",
            "zone_name": "Main Entrance",
            "assigned_volunteer_name": "John Volunteer",
            "assignment_status": "IN_PROGRESS",
            ...
        }
    ]
    ```
    
    **Returns:**
    - 200 OK: List of requirements with details
    - 403 Forbidden: Not an admin
    """
    return await RequirementService.list_requirements_with_details(
        event_id,
        admin,
        pillar=pillar
    )


@router.get(
    "/events/{event_id}/requirements/summary",
    response_model=RequirementSummary,
    summary="Get requirements summary statistics",
)
async def get_requirements_summary(
    event_id: str,
    user: UserResponse = Depends(get_current_user)
) -> RequirementSummary:
    """
    Get summary statistics for event requirements.
    
    **Authentication:** Required (Any role)
    
    **Use Case:** Dashboard widgets, progress tracking
    
    **Example Response:**
    ```json
    {
        "total": 25,
        "pending": 10,
        "in_progress": 8,
        "verified": 5,
        "failed": 2,
        "not_applicable": 0,
        "by_pillar": {
            "VENUE": 10,
            "COMMUNICATION": 5,
            "SEATING": 5,
            "FACILITIES": 5
        },
        "by_criticality": {
            "REQUIRED": 15,
            "IMPORTANT": 7,
            "RECOMMENDED": 3
        }
    }
    ```
    
    **Returns:**
    - 200 OK: Summary statistics
    - 404 Not Found: Event not found
    """
    return await RequirementService.get_requirements_summary(event_id, user)


@router.get(
    "/requirements/{requirement_id}",
    response_model=RequirementResponse,
    summary="Get requirement by ID",
)
async def get_requirement(
    requirement_id: str,
    user: UserResponse = Depends(get_current_user)
) -> RequirementResponse:
    """
    Get detailed information about a specific requirement.
    
    **Authentication:** Required (Any role)
    
    **Returns:**
    - 200 OK: Requirement data
    - 404 Not Found: Requirement not found
    """
    return await RequirementService.get_requirement(requirement_id, user)


@router.put(
    "/requirements/{requirement_id}",
    response_model=RequirementResponse,
    summary="Update requirement",
)
async def update_requirement(
    requirement_id: str,
    requirement_data: RequirementUpdate,
    admin: UserResponse = Depends(get_current_admin)
) -> RequirementResponse:
    """
    Update requirement fields (partial update).
    
    **Authentication:** Required (Admin only)
    
    **PATCH Semantics:** Only provided fields are updated
    
    **Example Request:**
    ```json
    {
        "criticality": "IMPORTANT",
        "target_value": {"type": "number", "value": 10}
    }
    ```
    
    **Returns:**
    - 200 OK: Updated requirement
    - 403 Forbidden: Not an admin
    - 404 Not Found: Requirement not found
    """
    return await RequirementService.update_requirement(
        requirement_id,
        requirement_data,
        admin
    )


@router.delete(
    "/requirements/{requirement_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete requirement",
)
async def delete_requirement(
    requirement_id: str,
    admin: UserResponse = Depends(get_current_admin)
) -> None:
    """
    Delete a requirement and all related assignments.
    
    **Authentication:** Required (Admin only)
    
    **Warning: Cascade delete!**
    - Requirement is permanently deleted
    - All assignments are deleted
    - All verifications are deleted
    
    **Use Case:**
    - Removing incorrect requirements
    - Simplifying event setup
    
    **Returns:**
    - 204 No Content: Deleted successfully
    - 403 Forbidden: Not an admin
    - 404 Not Found: Requirement not found
    """
    await RequirementService.delete_requirement(requirement_id, admin)


@router.get(
    "/requirement-types",
    response_model=dict,
    summary="Get supported requirement types",
)
async def get_requirement_types() -> dict:
    """
    Get all supported requirement types organized by pillar.
    
    **Authentication:** Not required (public reference)
    
    **Use Case:** Frontend dropdown population, validation reference
    
    **Example Response:**
    ```json
    {
        "VENUE": [
            "wheelchair_ramp",
            "accessible_entrance",
            "accessible_parking_spaces",
            ...
        ],
        "COMMUNICATION": [
            "braille_signage",
            "audio_announcements",
            ...
        ],
        ...
    }
    ```
    
    **Returns:**
    - 200 OK: Dictionary of requirement types by pillar
    """
    return REQUIREMENT_TYPES
