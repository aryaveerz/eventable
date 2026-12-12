"""
Zone management API endpoints.

Zones organize event venues into hierarchical structures. These endpoints
handle CRUD operations and hierarchical operations like tree building
and reordering.
"""

from fastapi import APIRouter, Depends, status
from typing import List
from app.models.zone import (
    ZoneCreate,
    ZoneUpdate,
    ZoneResponse,
    ZoneTreeResponse,
    ZoneReorderRequest,
)
from app.models.user import UserResponse
from app.services.zone_service import ZoneService
from app.dependencies import get_current_admin, get_current_user


router = APIRouter(prefix="/events/{event_id}/zones", tags=["Zones"])


@router.post(
    "/",
    response_model=ZoneResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new zone",
)
async def create_zone(
    event_id: str,
    zone_data: ZoneCreate,
    admin: UserResponse = Depends(get_current_admin)
) -> ZoneResponse:
    """
    Create a new zone for an event.
    
    **Authentication:** Required (Admin only)
    
    **Zone Hierarchy:**
    - VENUE: Root level (e.g., "Stadium")
    - BUILDING: Building within venue (e.g., "Main Stand")
    - FLOOR: Floor within building (e.g., "Level 2")
    - ROOM: Room on floor (e.g., "Conference Room A")
    - AREA: Area within room (e.g., "Stage Area")
    
    **Example Request:**
    ```json
    {
        "name": "Main Conference Hall",
        "description": "Primary event space",
        "zone_type": "VENUE",
        "parent_zone_id": null,
        "display_order": 0
    }
    ```
    
    **Business Rules:**
    - Only VENUE zones can be root (parent_zone_id = null)
    - Other zone types must have a parent
    - Parent must belong to the same event
    
    **Returns:**
    - 201 Created: Zone created successfully
    - 400 Bad Request: Invalid data or business rule violation
    - 401 Unauthorized: Not authenticated
    - 403 Forbidden: Not an admin
    - 404 Not Found: Event or parent zone not found
    """
    return await ZoneService.create_zone(event_id, zone_data, admin)


@router.get(
    "/",
    response_model=List[ZoneResponse],
    summary="List all zones (flat)",
)
async def list_zones(
    event_id: str,
    user: UserResponse = Depends(get_current_user)
) -> List[ZoneResponse]:
    """
    List all zones for an event (flat list, ordered by display_order).
    
    **Authentication:** Required (Any role)
    
    **Returns:** Flat list ordered by display_order
    
    **For hierarchical view, use GET /events/{event_id}/zones/tree**
    
    **Example Response:**
    ```json
    [
        {
            "id": "uuid-1",
            "name": "Main Venue",
            "zone_type": "VENUE",
            "parent_zone_id": null,
            "display_order": 0,
            ...
        },
        {
            "id": "uuid-2",
            "name": "Building A",
            "zone_type": "BUILDING",
            "parent_zone_id": "uuid-1",
            "display_order": 1,
            ...
        }
    ]
    ```
    
    **Returns:**
    - 200 OK: List of zones (may be empty)
    - 401 Unauthorized: Not authenticated
    - 404 Not Found: Event not found
    """
    return await ZoneService.list_zones(event_id, user)


@router.get(
    "/tree",
    response_model=ZoneTreeResponse,
    summary="Get zones as hierarchical tree",
)
async def get_zone_tree(
    event_id: str,
    user: UserResponse = Depends(get_current_user)
) -> ZoneTreeResponse:
    """
    Get zones organized as a hierarchical tree structure.
    
    **Authentication:** Required (Any role)
    
    **Response Structure:**
    - Root zones at top level
    - Children nested recursively
    - Easy for frontends to render tree UIs
    
    **Example Response:**
    ```json
    {
        "event_id": "uuid",
        "zones": [
            {
                "id": "uuid-1",
                "name": "Main Venue",
                "zone_type": "VENUE",
                "children": [
                    {
                        "id": "uuid-2",
                        "name": "Building A",
                        "zone_type": "BUILDING",
                        "children": [
                            {
                                "id": "uuid-3",
                                "name": "Floor 1",
                                "zone_type": "FLOOR",
                                "children": []
                            }
                        ]
                    }
                ]
            }
        ],
        "total_zones": 3
    }
    ```
    
    **Returns:**
    - 200 OK: Tree structure
    - 401 Unauthorized: Not authenticated
    - 404 Not Found: Event not found
    """
    return await ZoneService.get_zone_tree(event_id, user)


@router.get(
    "/{zone_id}",
    response_model=ZoneResponse,
    summary="Get zone by ID",
)
async def get_zone(
    event_id: str,
    zone_id: str,
    user: UserResponse = Depends(get_current_user)
) -> ZoneResponse:
    """
    Get detailed information about a specific zone.
    
    **Authentication:** Required (Any role)
    
    **Example:**
    ```
    GET /api/v1/events/event-uuid/zones/zone-uuid
    ```
    
    **Returns:**
    - 200 OK: Zone data
    - 401 Unauthorized: Not authenticated
    - 404 Not Found: Zone or event not found
    """
    return await ZoneService.get_zone(zone_id, user)


@router.put(
    "/{zone_id}",
    response_model=ZoneResponse,
    summary="Update zone",
)
async def update_zone(
    event_id: str,
    zone_id: str,
    zone_data: ZoneUpdate,
    admin: UserResponse = Depends(get_current_admin)
) -> ZoneResponse:
    """
    Update zone fields (partial update).
    
    **Authentication:** Required (Admin only)
    
    **PATCH Semantics:**
    - Only provided fields are updated
    - Omitted fields remain unchanged
    
    **Example Request:**
    ```json
    {
        "name": "Updated Zone Name",
        "description": "New description"
    }
    ```
    
    **Business Rules:**
    - Cannot set zone as its own parent (circular reference)
    - New parent must belong to same event
    
    **Returns:**
    - 200 OK: Zone updated successfully
    - 400 Bad Request: Invalid data or circular reference
    - 401 Unauthorized: Not authenticated
    - 403 Forbidden: Not an admin
    - 404 Not Found: Zone or parent not found
    """
    return await ZoneService.update_zone(zone_id, zone_data, admin)


@router.post(
    "/reorder",
    response_model=List[ZoneResponse],
    summary="Reorder zones",
)
async def reorder_zones(
    event_id: str,
    reorder_data: ZoneReorderRequest,
    admin: UserResponse = Depends(get_current_admin)
) -> List[ZoneResponse]:
    """
    Reorder zones by updating display_order.
    
    **Authentication:** Required (Admin only)
    
    **Use Case:**
    - Admin drags zones to reorder them in UI
    - Frontend sends new order as list of zone IDs
    - Backend updates display_order to match
    
    **Example Request:**
    ```json
    {
        "zone_ids": [
            "zone-uuid-3",
            "zone-uuid-1",
            "zone-uuid-2"
        ]
    }
    ```
    This will set:
    - zone-uuid-3: display_order = 0
    - zone-uuid-1: display_order = 1
    - zone-uuid-2: display_order = 2
    
    **Business Rules:**
    - All zone IDs must belong to this event
    - No duplicate zone IDs allowed
    
    **Returns:**
    - 200 OK: Zones in new order
    - 400 Bad Request: Invalid zone IDs or duplicates
    - 401 Unauthorized: Not authenticated
    - 403 Forbidden: Not an admin
    - 404 Not Found: Event or zone not found
    """
    return await ZoneService.reorder_zones(event_id, reorder_data, admin)


@router.delete(
    "/{zone_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete zone",
)
async def delete_zone(
    event_id: str,
    zone_id: str,
    admin: UserResponse = Depends(get_current_admin)
) -> None:
    """
    Delete a zone and all its children (cascade).
    
    **Authentication:** Required (Admin only)
    
    **Warning: Cascade delete!**
    - Zone is permanently deleted
    - All child zones are deleted (recursive)
    - All requirements in zone are deleted
    - All assignments for those requirements are deleted
    
    **Example:**
    ```
    DELETE /api/v1/events/event-uuid/zones/zone-uuid
    ```
    
    **Returns:**
    - 204 No Content: Zone deleted successfully
    - 401 Unauthorized: Not authenticated
    - 403 Forbidden: Not an admin
    - 404 Not Found: Zone or event not found
    """
    await ZoneService.delete_zone(zone_id, admin)
