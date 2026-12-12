"""
Feedback Routes

API endpoints for attendee feedback submission and management.

Public endpoints allow anonymous feedback submission.
Admin endpoints allow coordinators to view and analyze feedback.
"""

from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from app.models.feedback import (
    FeedbackCreate,
    FeedbackResponse,
    FeedbackSummary,
)
from app.models.user import UserResponse
from app.services.feedback_service import FeedbackService
from app.dependencies import get_current_admin
from app.utils.exceptions import EventAbleException


router = APIRouter(
    tags=["Feedback"],
)


@router.post(
    "/events/{event_id}/feedback",
    response_model=FeedbackResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit event feedback",
    description=(
        "Submit anonymous feedback for a published event. "
        "No authentication required - open to all attendees."
    ),
)
async def submit_feedback(
    event_id: str,
    feedback_data: FeedbackCreate,
):
    """
    Submit feedback for an event.
    
    Allows attendees to share their accessibility experience
    at the event. Feedback is anonymous by default, but attendees
    can optionally provide their name and email.
    
    Business Rules:
    - Only published events can receive feedback
    - Rating must be 1-5 stars (required)
    - Comment must be 10-2000 characters (required)
    - Name and email are optional (supports anonymous feedback)
    - Comments are sanitized to prevent XSS attacks
    
    Args:
    - event_id: UUID of the event
    - feedback_data: Feedback details (rating, comment, optional name/email)
    
    Returns:
    - Created feedback record with submission timestamp
    
    Raises:
    - 404: Event not found or not published
    - 400: Invalid feedback data (rating out of range, comment too short, etc.)
    
    Example Request:
    ```json
    {
        "rating": 4,
        "comment": "Great accessibility features overall. Ramps were excellent, but signage could be clearer.",
        "attendee_name": "John Doe",
        "attendee_email": "john@example.com"
    }
    ```
    
    Example Response:
    ```json
    {
        "id": "uuid",
        "event_id": "uuid",
        "rating": 4,
        "comment": "Great accessibility features...",
        "attendee_name": "John Doe",
        "attendee_email": "john@example.com",
        "submitted_at": "2024-01-15T14:30:00Z",
        "ai_category": null,
        "ai_sentiment": null,
        "ai_confidence": null
    }
    ```
    """
    try:
        feedback = await FeedbackService.submit_feedback(
            event_id=event_id,
            feedback_data=feedback_data,
        )
        return feedback
    except EventAbleException:
        raise
    except Exception as e:
        error_msg = str(e).lower()
        if "not found" in error_msg:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Event not found or not published",
            )
        elif "validation" in error_msg or "invalid" in error_msg:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(e),
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to submit feedback: {str(e)}",
            )


@router.get(
    "/events/{event_id}/feedback",
    response_model=List[FeedbackResponse],
    summary="List event feedback",
    description=(
        "Get all feedback for an event (admin only). "
        "Supports filtering by rating range and pagination."
    ),
)
async def list_feedback(
    event_id: str,
    min_rating: Optional[int] = Query(None, ge=1, le=5, description="Minimum rating filter"),
    max_rating: Optional[int] = Query(None, ge=1, le=5, description="Maximum rating filter"),
    limit: int = Query(50, ge=1, le=100, description="Number of records to return"),
    offset: int = Query(0, ge=0, description="Number of records to skip"),
    current_user: UserResponse = Depends(get_current_admin),
):
    """
    List feedback for an event (admin only).
    
    Allows coordinators to view attendee feedback and identify
    areas for improvement. Feedback is returned in reverse
    chronological order (newest first).
    
    Optional Filters:
    - min_rating: Show only feedback with rating >= this value
    - max_rating: Show only feedback with rating <= this value
    - limit: Number of records per page (default 50, max 100)
    - offset: Pagination offset
    
    Args:
    - event_id: UUID of the event
    - min_rating: Optional minimum rating filter (1-5)
    - max_rating: Optional maximum rating filter (1-5)
    - limit: Page size
    - offset: Pagination offset
    - current_user: Authenticated admin user
    
    Returns:
    - List of feedback records
    
    Raises:
    - 404: Event not found
    - 401: Not authenticated
    - 403: Not authorized (not admin/coordinator for this event)
    
    Example Response:
    ```json
    [
        {
            "id": "uuid",
            "event_id": "uuid",
            "rating": 4,
            "comment": "Great accessibility features...",
            "attendee_name": "John Doe",
            "attendee_email": "john@example.com",
            "submitted_at": "2024-01-15T14:30:00Z",
            "ai_category": "VENUE",
            "ai_sentiment": "POSITIVE",
            "ai_confidence": 0.92
        }
    ]
    ```
    """
    try:
        feedback_list = await FeedbackService.list_feedback(
            event_id=event_id,
            user=current_user,
            min_rating=min_rating,
            max_rating=max_rating,
            limit=limit,
            offset=offset,
        )
        return feedback_list
    except EventAbleException:
        raise
    except Exception as e:
        error_msg = str(e).lower()
        if "not found" in error_msg:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Event not found",
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to fetch feedback: {str(e)}",
            )


@router.get(
    "/events/{event_id}/feedback/summary",
    response_model=FeedbackSummary,
    summary="Get feedback summary",
    description=(
        "Get aggregate feedback statistics for an event (admin only). "
        "Shows rating distribution, averages, and recent samples."
    ),
)
async def get_feedback_summary(
    event_id: str,
    current_user: UserResponse = Depends(get_current_admin),
):
    """
    Get aggregate feedback statistics for an event.
    
    Returns summary statistics including:
    - Total feedback count
    - Average rating
    - Rating distribution (count per star rating)
    - Sentiment counts (positive, neutral, negative - from AI in Phase 5)
    - Category breakdown by pillar (from AI in Phase 5)
    - Recent feedback samples (last 5)
    
    Useful for dashboards and overview displays.
    
    Args:
    - event_id: UUID of the event
    - current_user: Authenticated admin user
    
    Returns:
    - Feedback summary statistics
    
    Raises:
    - 404: Event not found
    - 401: Not authenticated
    - 403: Not authorized
    
    Example Response:
    ```json
    {
        "total_feedback": 50,
        "average_rating": 4.2,
        "rating_distribution": {
            "1": 2,
            "2": 3,
            "3": 10,
            "4": 20,
            "5": 15
        },
        "positive_count": 35,
        "neutral_count": 10,
        "negative_count": 5,
        "by_pillar": {
            "VENUE": 25,
            "COMMUNICATION": 15,
            "SEATING": 10
        },
        "recent_feedback": [...]
    }
    ```
    """
    try:
        summary = await FeedbackService.get_feedback_summary(
            event_id=event_id,
            user=current_user,
        )
        return summary
    except EventAbleException:
        raise
    except Exception as e:
        error_msg = str(e).lower()
        if "not found" in error_msg:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Event not found",
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to generate feedback summary: {str(e)}",
            )
