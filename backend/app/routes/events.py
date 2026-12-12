"""
Event management API endpoints.

These endpoints handle the complete event lifecycle:
- Creation (DRAFT status)
- Reading (with organization filtering)
- Updating (partial updates)
- Deletion (cascade)
- Publishing (DRAFT → PUBLISHED)
"""

from fastapi import APIRouter, Depends, status, Query
from typing import List, Optional
from app.models.event import (
    EventCreate,
    EventUpdate,
    EventResponse,
    EventWithStats,
)
from app.models.user import UserResponse
from app.services.event_service import EventService
from app.dependencies import get_current_user, get_current_admin
from app.utils.enums import EventStatus


router = APIRouter(prefix="/events", tags=["Events"])


@router.post(
    "/",
    response_model=EventResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new event",
)
async def create_event(
    event_data: EventCreate,
    admin: UserResponse = Depends(get_current_admin)
) -> EventResponse:
    """
    Create a new event in DRAFT status.
    
    **Authentication:** Required (Admin only)
    
    **Business Rules:**
    - Event is created in DRAFT status
    - Event is associated with admin's organization
    - created_by is set to current admin
    
    **Example Request:**
    ```json
    {
        "title": "Tech Conference 2024",
        "description": "Annual technology conference",
        "start_date": "2024-07-15T09:00:00Z",
        "end_date": "2024-07-17T18:00:00Z",
        "location": "Convention Center, Main Hall",
        "timezone": "America/Los_Angeles"
    }
    ```
    
    **Returns:**
    - 201 Created: Event created successfully
    - 400 Bad Request: Invalid data (e.g., end_date before start_date)
    - 401 Unauthorized: Not authenticated
    - 403 Forbidden: Not an admin
    """
    return await EventService.create_event(event_data, admin)


@router.get(
    "/",
    response_model=List[EventResponse],
    summary="List all events",
)
async def list_events(
    status_filter: Optional[EventStatus] = Query(
        None,
        alias="status",
        description="Filter by event status"
    ),
    user: UserResponse = Depends(get_current_user)
) -> List[EventResponse]:
    """
    List all events for the authenticated user's organization.
    
    **Authentication:** Required (Any role)
    
    **Filtering:**
    - Automatically filtered by user's organization
    - Optional status filter (e.g., ?status=PUBLISHED)
    
    **Ordering:**
    - Events returned newest first (by created_at)
    
    **Example:**
    ```
    GET /api/v1/events
    GET /api/v1/events?status=PUBLISHED
    ```
    
    **Returns:**
    - 200 OK: List of events (may be empty)
    - 401 Unauthorized: Not authenticated
    """
    return await EventService.list_events(user, status_filter)


@router.get(
    "/{event_id}",
    response_model=EventResponse,
    summary="Get event by ID",
)
async def get_event(
    event_id: str,
    user: UserResponse = Depends(get_current_user)
) -> EventResponse:
    """
    Get detailed information about a specific event.
    
    **Authentication:** Required (Any role)
    
    **Access Control:**
    - Admin/Volunteer: Can see events in their organization
    - Public: Can only see PUBLISHED events (enforced at route level)
    
    **Example:**
    ```
    GET /api/v1/events/uuid-here
    ```
    
    **Returns:**
    - 200 OK: Event data
    - 401 Unauthorized: Not authenticated
    - 404 Not Found: Event not found or access denied
    """
    return await EventService.get_event(event_id, user)


@router.get(
    "/{event_id}/stats",
    response_model=EventWithStats,
    summary="Get event with accessibility statistics",
)
async def get_event_stats(
    event_id: str,
    user: UserResponse = Depends(get_current_user)
) -> EventWithStats:
    """
    Get event with calculated accessibility statistics.
    
    **Authentication:** Required (Any role)
    
    **Statistics Included:**
    - total_requirements: Total number of accessibility requirements
    - verified_requirements: Number marked as VERIFIED
    - accessibility_score: Percentage (0-100)
    
    **Example Response:**
    ```json
    {
        "id": "uuid",
        "title": "Tech Conference 2024",
        ...
        "total_requirements": 25,
        "verified_requirements": 20,
        "accessibility_score": 80
    }
    ```
    
    **Returns:**
    - 200 OK: Event with stats
    - 401 Unauthorized: Not authenticated
    - 404 Not Found: Event not found
    """
    return await EventService.get_event_with_stats(event_id, user)


@router.put(
    "/{event_id}",
    response_model=EventResponse,
    summary="Update event",
)
async def update_event(
    event_id: str,
    event_data: EventUpdate,
    admin: UserResponse = Depends(get_current_admin)
) -> EventResponse:
    """
    Update event fields (partial update).
    
    **Authentication:** Required (Admin only)
    
    **PATCH Semantics:**
    - Only provided fields are updated
    - Omitted fields remain unchanged
    - Can update single field or multiple fields
    
    **Example Request:**
    ```json
    {
        "title": "Updated Conference Name",
        "description": "New description"
    }
    ```
    (Other fields like dates, location remain unchanged)
    
    **Returns:**
    - 200 OK: Event updated successfully
    - 400 Bad Request: Invalid data
    - 401 Unauthorized: Not authenticated
    - 403 Forbidden: Not an admin
    - 404 Not Found: Event not found
    """
    return await EventService.update_event(event_id, event_data, admin)


@router.post(
    "/{event_id}/publish",
    response_model=EventResponse,
    summary="Publish event",
)
async def publish_event(
    event_id: str,
    admin: UserResponse = Depends(get_current_admin)
) -> EventResponse:
    """
    Publish an event (change status from DRAFT to PUBLISHED).
    
    **Authentication:** Required (Admin only)
    
    **Business Rules:**
    - Only DRAFT events can be published
    - Published events become visible to volunteers and public
    - In Phase 2, will require at least one accessibility requirement
    
    **Example:**
    ```
    POST /api/v1/events/uuid-here/publish
    ```
    
    **Returns:**
    - 200 OK: Event published successfully
    - 400 Bad Request: Event not in DRAFT status
    - 401 Unauthorized: Not authenticated
    - 403 Forbidden: Not an admin
    - 404 Not Found: Event not found
    """
    return await EventService.publish_event(event_id, admin)


@router.delete(
    "/{event_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete event",
)
async def delete_event(
    event_id: str,
    admin: UserResponse = Depends(get_current_admin)
) -> None:
    """
    Delete an event and all associated data.
    
    **Authentication:** Required (Admin only)
    
    **Warning: This is a hard delete!**
    - Event is permanently deleted
    - All zones are deleted (cascade)
    - All requirements are deleted (cascade)
    - All assignments are deleted (cascade)
    - All verifications are deleted (cascade)
    
    **Use Case:**
    - Removing test events
    - Cleaning up cancelled events
    
    **Example:**
    ```
    DELETE /api/v1/events/uuid-here
    ```
    
    **Returns:**
    - 204 No Content: Event deleted successfully
    - 401 Unauthorized: Not authenticated
    - 403 Forbidden: Not an admin
    - 404 Not Found: Event not found
    """
    await EventService.delete_event(event_id, admin)
