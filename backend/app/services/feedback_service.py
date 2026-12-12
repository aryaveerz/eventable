"""
Feedback Service

Business logic for attendee feedback collection and management.

Feedback is anonymous by default, allowing attendees to share honest
experiences without fear of identification. Optionally, attendees can
provide their contact information for follow-up.
"""

from typing import List, Optional
from datetime import datetime
from app.database import supabase
from app.models.feedback import (
    FeedbackCreate,
    FeedbackResponse,
    FeedbackSummary,
)
from app.models.user import UserResponse
from app.services.event_service import EventService
from app.utils.enums import EventStatus
from app.utils.exceptions import (
    ResourceNotFoundError,
    ValidationError,
    DatabaseError,
)
from app.utils.validators import validate_uuid


class FeedbackService:
    """Service for feedback operations."""
    
    @staticmethod
    async def submit_feedback(
        event_id: str,
        feedback_data: FeedbackCreate,
    ) -> FeedbackResponse:
        """
        Submit anonymous feedback for a published event.
        
        No authentication required - this is a public endpoint.
        Only published events can receive feedback.
        
        Args:
            event_id: Event UUID
            feedback_data: Feedback submission data
        
        Returns:
            Created feedback record
        
        Raises:
            ResourceNotFoundError: Event not found or not published
            ValidationError: Invalid feedback data
        """
        try:
            validate_uuid(event_id, "event_id")
            # Verify event exists and is published
            event_response = supabase.table("events")\
                .select("id, status, accept_reviews")\
                .eq("id", event_id)\
                .single()\
                .execute()
            
            if not event_response.data:
                raise ResourceNotFoundError("Event", event_id)
            
            event = event_response.data
            
            # Only published events can receive feedback
            if event["status"] != EventStatus.PUBLISHED.value:
                raise ValidationError(
                    "Feedback can only be submitted for published events"
                )
            if event.get("accept_reviews") is False:
                raise ValidationError(
                    "Reviews are disabled for this event"
                )
            
            # Validate rating
            if feedback_data.rating < 1 or feedback_data.rating > 5:
                raise ValidationError("Rating must be between 1 and 5")
            
            # Prepare feedback data for insertion
            insert_data = {
                **feedback_data.model_dump(),
                "event_id": event_id,
                "created_at": datetime.utcnow().isoformat(),
                # AI analysis fields (populated in Phase 5)
                "ai_category": None,
                "ai_sentiment": None,
                "ai_confidence": None,
            }
            
            # Insert feedback
            feedback_response = supabase.table("feedback")\
                .insert(insert_data)\
                .execute()
            
            if not feedback_response.data:
                raise DatabaseError("Failed to submit feedback")
            
            return FeedbackResponse(**feedback_response.data[0])
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to submit feedback: {str(e)}")
    
    @staticmethod
    async def list_feedback(
        event_id: str,
        user: UserResponse,
        min_rating: Optional[int] = None,
        max_rating: Optional[int] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> List[FeedbackResponse]:
        """
        List feedback for an event (admin only).
        
        Allows coordinators to view attendee feedback and identify
        areas for improvement.
        
        Args:
            event_id: Event UUID
            user: Authenticated admin user
            min_rating: Optional minimum rating filter
            max_rating: Optional maximum rating filter
            limit: Number of records to return
            offset: Number of records to skip
        
        Returns:
            List of feedback records
        
        Raises:
            ResourceNotFoundError: Event not found
        """
        try:
            # Verify event exists and user has access
            await EventService.get_event(event_id, user)
            
            # Build query
            query = supabase.table("feedback")\
                .select("*")\
                .eq("event_id", event_id)\
                .order("created_at", desc=True)\
                .range(offset, offset + limit - 1)
            
            # Apply rating filters
            if min_rating is not None:
                query = query.gte("rating", min_rating)
            if max_rating is not None:
                query = query.lte("rating", max_rating)
            
            response = query.execute()
            
            return [FeedbackResponse(**f) for f in response.data]
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to fetch feedback: {str(e)}")
    
    @staticmethod
    async def get_feedback_summary(
        event_id: str,
        user: UserResponse,
    ) -> FeedbackSummary:
        """
        Get aggregate feedback statistics for an event.
        
        Shows rating distribution, averages, and recent feedback samples.
        
        Args:
            event_id: Event UUID
            user: Authenticated admin user
        
        Returns:
            Feedback summary statistics
        
        Raises:
            ResourceNotFoundError: Event not found
        """
        try:
            # Verify event exists and user has access
            await EventService.get_event(event_id, user)
            
            # Get all feedback for event
            feedback_response = supabase.table("feedback")\
                .select("*")\
                .eq("event_id", event_id)\
                .execute()
            
            feedback_list = feedback_response.data
            total = len(feedback_list)
            
            if total == 0:
                return FeedbackSummary(
                    total_feedback=0,
                    average_rating=0.0,
                    rating_distribution={1: 0, 2: 0, 3: 0, 4: 0, 5: 0},
                    positive_count=0,
                    neutral_count=0,
                    negative_count=0,
                    by_pillar={},
                    recent_feedback=[],
                )
            
            # Calculate average rating
            average = sum(f["rating"] for f in feedback_list) / total
            
            # Calculate rating distribution
            rating_dist = {1: 0, 2: 0, 3: 0, 4: 0, 5: 0}
            for f in feedback_list:
                rating_dist[f["rating"]] += 1
            
            # Count by sentiment (from AI analysis in Phase 5)
            positive = sum(1 for f in feedback_list if f.get("ai_sentiment") == "POSITIVE")
            neutral = sum(1 for f in feedback_list if f.get("ai_sentiment") == "NEUTRAL")
            negative = sum(1 for f in feedback_list if f.get("ai_sentiment") == "NEGATIVE")
            
            # Count by pillar (from AI categorization in Phase 5)
            by_pillar = {}
            for f in feedback_list:
                category = f.get("ai_category")
                if category:
                    by_pillar[category] = by_pillar.get(category, 0) + 1
            
            # Get recent feedback (last 5)
            recent = sorted(
                feedback_list,
                key=lambda x: x.get("created_at") or x.get("submitted_at") or "",
                reverse=True
            )[:5]
            recent_feedback = [FeedbackResponse(**f) for f in recent]
            
            return FeedbackSummary(
                total_feedback=total,
                average_rating=round(average, 2),
                rating_distribution=rating_dist,
                positive_count=positive,
                neutral_count=neutral,
                negative_count=negative,
                by_pillar=by_pillar,
                recent_feedback=recent_feedback,
            )
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to generate feedback summary: {str(e)}")
    
    @staticmethod
    def validate_rating(rating: int) -> bool:
        """
        Validate that rating is in valid range (1-5).
        
        Args:
            rating: Rating value to validate
        
        Returns:
            True if valid, False otherwise
        """
        return 1 <= rating <= 5
