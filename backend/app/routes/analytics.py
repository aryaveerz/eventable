"""
Analytics Routes

API endpoints for AI-powered feedback analysis and insights.

Provides context-aware categorization, sentiment analysis, and actionable
recommendations based on event requirements and verification results.
"""

from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from app.models.analytics import (
    AnalyzeRequest,
    AnalysisResult,
    InsightsResponse,
)
from app.models.feedback import FeedbackResponse
from app.models.user import UserResponse
from app.services import AI_AVAILABLE
from app.dependencies import get_current_admin
from app.utils.enums import FeedbackCategory, FeedbackSentiment
from app.utils.exceptions import EventAbleException

# Conditional import
if AI_AVAILABLE:
    from app.services.analytics_service import AnalyticsService


router = APIRouter(
    tags=["AI Analytics"],
)


def check_ai_available():
    """Raise error if AI services unavailable."""
    if not AI_AVAILABLE:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "AI analytics unavailable due to Python 3.14 compatibility issues. "
                "Please use Python 3.11 or 3.12 for full AI functionality. "
                "All other EventAble features (46 endpoints) work perfectly."
            )
        )


@router.post(
    "/events/{event_id}/analyze-feedback",
    response_model=AnalysisResult,
    summary="Trigger AI feedback analysis",
    description=(
        "Analyze event feedback using Gemini AI with event-specific context. "
        "Categorizes feedback into accessibility pillars and determines sentiment. "
        "Admin only."
    ),
)
async def analyze_feedback(
    event_id: str,
    request: AnalyzeRequest = AnalyzeRequest(),
    current_user: UserResponse = Depends(get_current_admin),
):
    """
    Trigger AI analysis of event feedback.

    Fetches uncategorized feedback, loads event requirements as context,
    runs batched Gemini categorization, and persists labels and confidence scores.
    
    **Process:**
    1. Fetches uncategorized feedback
    2. Loads event context (requirements)
    3. Sends to Gemini AI in batches of 10
    4. Categorizes by pillar (VENUE, COMMUNICATION, SEATING, FACILITIES)
    5. Determines sentiment (POSITIVE, NEUTRAL, NEGATIVE)
    6. Maps feedback to specific requirement types
    7. Flags low-confidence predictions for manual review
    8. Updates database with results
    
    **Request Body:**
    ```json
    {
        "limit": 100,
        "min_confidence": 0.7,
        "force_reanalyze": false
    }
    ```
    
    **Response:**
    ```json
    {
        "event_id": "uuid",
        "analyzed_count": 45,
        "skipped_count": 0,
        "failed_count": 0,
        "distribution": {
            "by_category": {"VENUE": 20, "COMMUNICATION": 15, ...},
            "by_sentiment": {"POSITIVE": 30, "NEGATIVE": 10, ...},
            "average_confidence": 0.87,
            "low_confidence_count": 3
        },
        "categorizations": [...],
        "duration_seconds": 12.5
    }
    ```
    
    Args:
    - event_id: UUID of the event
    - request: Analysis parameters (optional)
    - current_user: Authenticated admin user
    
    Returns:
    - Analysis results with categorizations and distribution
    
    Raises:
    - 404: Event not found
    - 401: Not authenticated
    - 403: Not authorized (not admin)
    - 503: AI services unavailable (Python 3.14 compatibility)
    """
    check_ai_available()
    
    try:
        result = await AnalyticsService.analyze_feedback(
            event_id=event_id,
            user=current_user,
            request=request,
        )
        return result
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
                detail=f"Failed to analyze feedback: {str(e)}",
            )


@router.get(
    "/events/{event_id}/feedback/categorized",
    response_model=List[FeedbackResponse],
    summary="Get categorized feedback",
    description=(
        "Get AI-categorized feedback with optional filters. "
        "Filter by category, sentiment, or confidence threshold. "
        "Admin only."
    ),
)
async def get_categorized_feedback(
    event_id: str,
    category: Optional[FeedbackCategory] = Query(None, description="Filter by category"),
    sentiment: Optional[FeedbackSentiment] = Query(None, description="Filter by sentiment"),
    min_confidence: Optional[float] = Query(None, ge=0.0, le=1.0, description="Minimum confidence"),
    limit: int = Query(50, ge=1, le=100, description="Page size"),
    offset: int = Query(0, ge=0, description="Pagination offset"),
    current_user: UserResponse = Depends(get_current_admin),
):
    """
    Get AI-categorized feedback with filters.
    
    Allows coordinators to:
    - View feedback by accessibility pillar
    - Filter by sentiment to find problems
    - Focus on high-confidence predictions
    - Review low-confidence predictions manually
    
    **Example Queries:**
    - Negative VENUE feedback: `?category=VENUE&sentiment=NEGATIVE`
    - High-confidence issues: `?min_confidence=0.8&sentiment=NEGATIVE`
    - Low-confidence for review: `?min_confidence=0&limit=100` (sort by confidence ASC)
    
    **Response:**
    ```json
    [
        {
            "id": "uuid",
            "event_id": "uuid",
            "rating": 3,
            "comment": "Couldn't find accessible parking",
            "ai_category": "VENUE",
            "ai_sentiment": "NEGATIVE",
            "ai_confidence": 0.92,
            "submitted_at": "2024-01-15T14:30:00Z"
        }
    ]
    ```
    
    Args:
    - event_id: UUID of the event
    - category: Optional pillar filter
    - sentiment: Optional sentiment filter
    - min_confidence: Optional confidence threshold
    - limit: Page size
    - offset: Pagination offset
    - current_user: Authenticated admin user
    
    Returns:
    - List of categorized feedback matching filters
    
    Raises:
    - 404: Event not found
    - 401: Not authenticated
    - 403: Not authorized
    - 503: AI services unavailable (Python 3.14 compatibility)
    """
    check_ai_available()
    
    try:
        feedback = await AnalyticsService.get_categorized_feedback(
            event_id=event_id,
            user=current_user,
            category=category,
            sentiment=sentiment,
            min_confidence=min_confidence,
            limit=limit,
            offset=offset,
        )
        return feedback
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
                detail=f"Failed to fetch categorized feedback: {str(e)}",
            )


@router.get(
    "/events/{event_id}/insights",
    response_model=InsightsResponse,
    summary="Get AI-generated insights",
    description=(
        "Get comprehensive AI-powered accessibility insights. "
        "Cross-references feedback with requirements and verifications. "
        "Admin only."
    ),
)
async def get_event_insights(
    event_id: str,
    current_user: UserResponse = Depends(get_current_admin),
):
    """
    Get AI-generated accessibility insights for an event.

    Cross-references categorized attendee feedback with event requirements
    and volunteer verification results.
    
    1. **Context-Aware Analysis**: AI understands event's specific requirements
    2. **Cross-Validation**: Compares feedback with verification results
    3. **Prioritization**: Identifies urgent vs nice-to-have improvements
    4. **Actionable**: Specific recommendations tied to requirements
    5. **Transparent**: Shows confidence scores and analysis metadata
    
    **What You Get:**
    - Executive summary of accessibility performance
    - Strengths (what's working well)
    - Improvements needed (what's broken)
    - Prioritized recommendations (what to fix first)
    - Pillar-specific breakdown
    - Feedback vs verification correlation (unique!)
    
    **Response:**
    ```json
    {
        "event_id": "uuid",
        "event_title": "Tech Conference 2024",
        "total_feedback_analyzed": 45,
        "analysis_timestamp": "2024-01-15T16:30:00Z",
        "average_confidence": 0.87,
        
        "summary": "Overall positive accessibility experience with 90% attendee satisfaction. Venue features highly praised, but signage clarity needs improvement.",
        
        "overall_sentiment_score": 0.75,
        
        "strengths": [
            "Wheelchair ramps at all entrances received unanimous praise (20 positive mentions)",
            "Accessible parking spaces well-marked and conveniently located (95% satisfaction)",
            "Elevator access to all floors functioning well"
        ],
        
        "improvements_needed": [
            "Braille signage missing in hallways (8 negative mentions)",
            "Audio announcements inconsistent in breakout rooms",
            "Wheelchair seating sightlines partially obstructed in main hall"
        ],
        
        "recommendations": [
            "Install braille signage throughout venue (addresses 18% of negative feedback)",
            "Add audio induction loops in all conference rooms",
            "Relocate wheelchair seating to Section B for better sightlines",
            "Increase accessible parking by 20% based on demand patterns"
        ],
        
        "urgent_issues": [
            "Braille signage (COMMUNICATION pillar) - multiple complaints"
        ],
        
        "high_priority_issues": [
            "Wheelchair seating sightlines (SEATING pillar)",
            "Accessible parking capacity (VENUE pillar)"
        ],
        
        "medium_priority_issues": [
            "Audio loop installation (enhancement)",
            "Wayfinding improvements (quality of life)"
        ],
        
        "pillar_insights": [
            {
                "pillar": "VENUE",
                "total_feedback": 20,
                "positive_count": 18,
                "negative_count": 2,
                "sentiment_ratio": 0.80,
                "priority_level": "LOW"
            },
            {
                "pillar": "COMMUNICATION",
                "total_feedback": 15,
                "positive_count": 7,
                "negative_count": 8,
                "sentiment_ratio": -0.07,
                "priority_level": "URGENT"
            }
        ],
        
        "feedback_vs_verification_correlation": {
            "feedback_total": 45,
            "verification_total": 42,
            "negative_feedback_by_pillar": {
                "COMMUNICATION": 8,
                "SEATING": 3,
                "VENUE": 2
            },
            "alignment_analysis": "Negative COMMUNICATION feedback aligns with failed signage verifications"
        }
    }
    ```
    
    Args:
    - event_id: UUID of the event
    - current_user: Authenticated admin user
    
    Returns:
    - Comprehensive insights with recommendations
    
    Raises:
    - 404: Event not found
    - 400: No categorized feedback (run analysis first)
    - 401: Not authenticated
    - 403: Not authorized
    - 503: AI services unavailable (Python 3.14 compatibility)
    """
    check_ai_available()
    
    try:
        insights = await AnalyticsService.generate_insights(
            event_id=event_id,
            user=current_user,
        )
        return insights
    except EventAbleException:
        raise
    except Exception as e:
        error_msg = str(e).lower()
        if "not found" in error_msg:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Event not found",
            )
        elif "no categorized feedback" in error_msg:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No categorized feedback found. Please run analysis first using POST /events/{event_id}/analyze-feedback",
            )
        elif "validation" in error_msg:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(e),
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to generate insights: {str(e)}",
            )
