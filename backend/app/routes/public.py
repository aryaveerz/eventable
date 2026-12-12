"""
Public Routes

Public-facing API endpoints that don't require authentication.

These endpoints allow prospective attendees to view event accessibility
information before attending. Only published events are shown.
"""

from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query, status
from app.models.public import (
    PublicEventResponse,
    PublicEventDetail,
    AccessibilityStats,
)
from app.services.public_service import PublicService
from app.utils.exceptions import EventAbleException


router = APIRouter(
    prefix="/public",
    tags=["Public"],
)


@router.get(
    "/events",
    response_model=List[PublicEventResponse],
    summary="List published events",
    description=(
        "Get all published events with accessibility scores. "
        "No authentication required - open to public."
    ),
)
async def list_public_events(
    state: Optional[str] = Query(
        None,
        description="Optional state or region filter (matches event location)",
    ),
):
    """
    List all published events with accessibility information.
    
    Returns events sorted by start date (soonest first).
    Each event includes:
    - Basic event details (title, location, dates)
    - Overall accessibility score (0-100%)
    - Total and verified requirement counts
    
    This allows prospective attendees to assess event accessibility
    before deciding to attend.
    
    Returns:
    - List of published events with scores
    
    Example Response:
    ```json
    [
        {
            "id": "uuid",
            "title": "Tech Conference 2024",
            "description": "Annual tech conference",
            "start_date": "2024-06-15T09:00:00Z",
            "end_date": "2024-06-17T18:00:00Z",
            "location": "Convention Center, Downtown",
            "timezone": "America/New_York",
            "accessibility_score": 92,
            "total_requirements": 45,
            "verified_requirements": 41
        }
    ]
    ```
    """
    try:
        events = await PublicService.list_public_events(state=state)
        return events
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch public events: {str(e)}",
        )


@router.get(
    "/events/{event_id}",
    response_model=PublicEventDetail,
    summary="Get event accessibility details",
    description=(
        "Get detailed accessibility information for a published event. "
        "Includes zones, requirements, pillar scores, and feedback stats. "
        "No authentication required."
    ),
)
async def get_public_event_detail(event_id: str):
    """
    Get detailed accessibility information for a published event.
    
    Shows comprehensive accessibility details including:
    - Overall accessibility score
    - Pillar-specific scores (VENUE, COMMUNICATION, SEATING, FACILITIES)
    - Zones with accessibility features
    - Requirements and their verification status
    - Average feedback rating from attendees
    
    This gives prospective attendees a complete picture of what
    accessibility accommodations are available.
    
    Args:
    - event_id: UUID of the event
    
    Returns:
    - Detailed event information with accessibility breakdown
    
    Raises:
    - 404: Event not found or not published
    
    Example Response:
    ```json
    {
        "id": "uuid",
        "title": "Tech Conference 2024",
        "accessibility_score": 92,
        "pillar_scores": {
            "VENUE": {"pillar": "VENUE", "score": 95, "total_requirements": 20, "verified_requirements": 19},
            "COMMUNICATION": {"pillar": "COMMUNICATION", "score": 90, ...}
        },
        "zones": [
            {"name": "Main Auditorium", "zone_type": "ROOM", "description": "..."}
        ],
        "requirements": [
            {"pillar": "VENUE", "requirement_type": "RAMP_ACCESS", "status": "VERIFIED", "zone_name": "Main Entrance"}
        ],
        "average_rating": 4.5,
        "total_feedback": 25
    }
    ```
    """
    try:
        event_detail = await PublicService.get_public_event_detail(event_id)
        return event_detail
    except EventAbleException:
        raise
    except Exception as e:
        error_msg = str(e).lower()
        if "not found" in error_msg:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Event not found or not published",
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to fetch event details: {str(e)}",
            )


@router.get(
    "/events/{event_id}/stats",
    response_model=AccessibilityStats,
    summary="Get accessibility statistics",
    description=(
        "Get standalone accessibility statistics for an event. "
        "Useful for comparison and tracking. No authentication required."
    ),
)
async def get_accessibility_stats(event_id: str):
    """
    Get accessibility statistics for a published event.
    
    Returns detailed statistics including:
    - Overall score and counts
    - Failed and pending requirement counts
    - Pillar-specific scores
    - Completion details by pillar
    
    This endpoint is optimized for displaying stats in charts
    and comparison views.
    
    Args:
    - event_id: UUID of the event
    
    Returns:
    - Accessibility statistics
    
    Raises:
    - 404: Event not found or not published
    
    Example Response:
    ```json
    {
        "event_id": "uuid",
        "event_title": "Tech Conference 2024",
        "accessibility_score": 92,
        "total_requirements": 45,
        "verified_requirements": 41,
        "failed_requirements": 2,
        "pending_requirements": 2,
        "pillar_scores": {
            "VENUE": 95,
            "COMMUNICATION": 90,
            "SEATING": 88,
            "FACILITIES": 92
        },
        "completion_by_pillar": {
            "VENUE": {"total": 20, "verified": 19},
            "COMMUNICATION": {"total": 10, "verified": 9}
        },
        "last_updated": "2024-01-15T10:30:00Z"
    }
    ```
    """
    try:
        stats = await PublicService.get_accessibility_stats(event_id)
        return stats
    except EventAbleException:
        raise
    except Exception as e:
        error_msg = str(e).lower()
        if "not found" in error_msg:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Event not found or not published",
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to fetch accessibility stats: {str(e)}",
            )
