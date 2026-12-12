"""
Public Service

Business logic for public-facing API (no authentication required).

This service provides accessibility information to prospective attendees
without requiring them to log in. Only published events are shown.
"""

from typing import List, Optional
from datetime import datetime
from app.database import supabase
from app.models.public import (
    PublicEventResponse,
    PublicEventDetail,
    AccessibilityStats,
    PillarScore,
    PublicZoneInfo,
    PublicRequirementInfo,
)
from app.utils.enums import EventStatus, AccessibilityPillar, RequirementStatus
from app.utils.exceptions import ResourceNotFoundError, DatabaseError, ValidationError
from app.utils.validators import validate_uuid


class PublicService:
    """Service for public API operations."""
    
    @staticmethod
    async def list_public_events(state: Optional[str] = None) -> List[PublicEventResponse]:
        """
        List all published events with accessibility scores.
        
        Only events with status=PUBLISHED are shown.
        No authentication or organization filtering required.
        
        Returns:
            List of published events with accessibility scores
        """
        try:
            # Get all published events
            events_response = supabase.table("events")\
                .select("*")\
                .eq("status", EventStatus.PUBLISHED.value)\
                .order("start_date", desc=False)\
                .execute()
            
            if not events_response.data:
                return []
            
            # Calculate accessibility scores for each event
            normalized_state = state.strip().lower() if state else None
            public_events = []
            for event in events_response.data:
                if normalized_state:
                    ev_state = (event.get("state") or "").lower()
                    ev_loc = (event.get("location") or "").lower()
                    if normalized_state not in ev_state and normalized_state not in ev_loc:
                        continue
                # Calculate score
                stats = await PublicService._calculate_accessibility_score(event["id"])
                
                # Build public response
                public_event = PublicEventResponse(
                    id=event["id"],
                    title=event["title"],
                    description=event.get("description"),
                    start_date=event["start_date"],
                    end_date=event["end_date"],
                    location=event["location"],
                    state=event.get("state"),
                    poster_url=event.get("poster_url"),
                    terms_and_conditions=event.get("terms_and_conditions"),
                    accept_reviews=event.get("accept_reviews", True),
                    map_url=event.get("map_url"),
                    latitude=event.get("latitude"),
                    longitude=event.get("longitude"),
                    timezone=event.get("timezone", "UTC"),
                    accessibility_score=stats["score"],
                    total_requirements=stats["total"],
                    verified_requirements=stats["verified"],
                )
                
                public_events.append(public_event)
            
            return public_events
        
        except Exception as e:
            raise DatabaseError(f"Failed to fetch public events: {str(e)}")
    
    @staticmethod
    async def get_public_event_detail(event_id: str) -> PublicEventDetail:
        """
        Get detailed accessibility information for a published event.
        
        Includes zones, requirements, pillar scores, and feedback stats.
        
        Args:
            event_id: Event UUID
        
        Returns:
            Detailed public event information
        
        Raises:
            ResourceNotFoundError: Event not found or not published
        """
        try:
            validate_uuid(event_id, "event_id")
            # Get event (must be published)
            event_response = supabase.table("events")\
                .select("*")\
                .eq("id", event_id)\
                .eq("status", EventStatus.PUBLISHED.value)\
                .single()\
                .execute()
            
            if not event_response.data:
                raise ResourceNotFoundError("Event", event_id)
            
            event = event_response.data
            
            # Calculate accessibility scores
            stats = await PublicService._calculate_accessibility_score(event_id)
            pillar_scores_dict = await PublicService._calculate_pillar_scores(event_id)
            
            # Get zones
            zones_response = supabase.table("zones")\
                .select("*")\
                .eq("event_id", event_id)\
                .order("display_order")\
                .execute()
            
            zones = [
                PublicZoneInfo(
                    name=z["name"],
                    zone_type=z["zone_type"],
                    description=z.get("description")
                )
                for z in zones_response.data
            ]
            
            # Get requirements with zone names
            requirements_response = supabase.table("requirements")\
                .select("*, zones(name)")\
                .eq("event_id", event_id)\
                .execute()
            
            requirements = [
                PublicRequirementInfo(
                    pillar=r["pillar"],
                    requirement_type=r["requirement_type"],
                    status=r["status"],
                    zone_name=r["zones"]["name"] if r.get("zones") else "Unknown"
                )
                for r in requirements_response.data
            ]
            
            # Get feedback stats
            feedback_stats = await PublicService._get_feedback_stats(event_id)
            
            # Build detailed response
            return PublicEventDetail(
                id=event["id"],
                title=event["title"],
                description=event.get("description"),
                start_date=event["start_date"],
                end_date=event["end_date"],
                location=event["location"],
                state=event.get("state"),
                poster_url=event.get("poster_url"),
                terms_and_conditions=event.get("terms_and_conditions"),
                accept_reviews=event.get("accept_reviews", True),
                map_url=event.get("map_url"),
                latitude=event.get("latitude"),
                longitude=event.get("longitude"),
                timezone=event.get("timezone", "UTC"),
                accessibility_score=stats["score"],
                total_requirements=stats["total"],
                verified_requirements=stats["verified"],
                pillar_scores=pillar_scores_dict,
                zones=zones,
                requirements=requirements,
                average_rating=feedback_stats.get("average_rating"),
                total_feedback=feedback_stats.get("total", 0),
            )
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to fetch event details: {str(e)}")
    
    @staticmethod
    async def get_accessibility_stats(event_id: str) -> AccessibilityStats:
        """
        Get standalone accessibility statistics for an event.
        
        Useful for dashboards and comparison views.
        
        Args:
            event_id: Event UUID
        
        Returns:
            Accessibility statistics
        """
        try:
            validate_uuid(event_id, "event_id")
            # Get event title
            event_response = supabase.table("events")\
                .select("title")\
                .eq("id", event_id)\
                .eq("status", EventStatus.PUBLISHED.value)\
                .single()\
                .execute()
            
            if not event_response.data:
                raise ResourceNotFoundError("Event", event_id)
            
            # Calculate scores
            overall_stats = await PublicService._calculate_accessibility_score(event_id)
            pillar_scores = await PublicService._calculate_pillar_scores(event_id)
            pillar_completion = await PublicService._get_pillar_completion_details(event_id)
            
            # Get requirements
            requirements_response = supabase.table("requirements")\
                .select("*")\
                .eq("event_id", event_id)\
                .execute()
            
            failed_count = sum(1 for r in requirements_response.data if r["status"] == "FAILED")
            pending_count = sum(1 for r in requirements_response.data 
                              if r["status"] in ["PENDING", "IN_PROGRESS"])
            
            # Build pillar scores dict
            pillar_scores_int = {k: v.score for k, v in pillar_scores.items()}
            
            return AccessibilityStats(
                event_id=event_id,
                event_title=event_response.data["title"],
                accessibility_score=overall_stats["score"],
                total_requirements=overall_stats["total"],
                verified_requirements=overall_stats["verified"],
                failed_requirements=failed_count,
                pending_requirements=pending_count,
                pillar_scores=pillar_scores_int,
                completion_by_pillar=pillar_completion,
                last_updated=datetime.utcnow(),
            )
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to fetch accessibility stats: {str(e)}")
    
    @staticmethod
    async def _calculate_accessibility_score(event_id: str) -> dict:
        """
        Calculate overall accessibility score for an event.
        
        Score = (verified_requirements / total_requirements) * 100
        
        A requirement is "verified" if its status is VERIFIED.
        
        Args:
            event_id: Event UUID
        
        Returns:
            Dict with score, total, and verified counts
        """
        try:
            # Get all requirements for event
            requirements_response = supabase.table("requirements")\
                .select("status")\
                .eq("event_id", event_id)\
                .execute()
            
            requirements = requirements_response.data
            total = len(requirements)
            
            if total == 0:
                return {"score": 0, "total": 0, "verified": 0}
            
            # Count verified requirements (status = VERIFIED)
            verified = sum(
                1 for req in requirements 
                if req["status"] == RequirementStatus.VERIFIED.value
            )
            
            # Calculate score (0-100)
            score = int((verified / total) * 100)
            
            return {
                "score": score,
                "total": total,
                "verified": verified,
            }
        
        except Exception as e:
            # Return zero score on error rather than failing the request
            print(f"Error calculating accessibility score: {str(e)}")
            return {"score": 0, "total": 0, "verified": 0}
    
    @staticmethod
    async def _calculate_pillar_scores(event_id: str) -> dict[str, PillarScore]:
        """
        Calculate accessibility scores by pillar.
        
        Returns a dict mapping pillar names to PillarScore objects.
        
        Args:
            event_id: Event UUID
        
        Returns:
            Dict of {pillar_name: PillarScore}
        """
        try:
            # Get all requirements grouped by pillar
            requirements_response = supabase.table("requirements")\
                .select("pillar, status")\
                .eq("event_id", event_id)\
                .execute()
            
            requirements = requirements_response.data
            pillar_scores = {}
            
            # Calculate score for each pillar
            for pillar in AccessibilityPillar:
                pillar_reqs = [
                    r for r in requirements 
                    if r["pillar"] == pillar.value
                ]
                
                total = len(pillar_reqs)
                if total == 0:
                    # No requirements for this pillar
                    pillar_scores[pillar.value] = PillarScore(
                        pillar=pillar.value,
                        score=0,
                        total_requirements=0,
                        verified_requirements=0,
                    )
                    continue
                
                # Count verified in this pillar
                verified = sum(
                    1 for r in pillar_reqs 
                    if r["status"] == RequirementStatus.VERIFIED.value
                )
                
                score = int((verified / total) * 100)
                
                pillar_scores[pillar.value] = PillarScore(
                    pillar=pillar.value,
                    score=score,
                    total_requirements=total,
                    verified_requirements=verified,
                )
            
            return pillar_scores
        
        except Exception as e:
            print(f"Error calculating pillar scores: {str(e)}")
            # Return empty scores for all pillars
            return {
                pillar.value: PillarScore(
                    pillar=pillar.value,
                    score=0,
                    total_requirements=0,
                    verified_requirements=0,
                )
                for pillar in AccessibilityPillar
            }
    
    @staticmethod
    async def _get_pillar_completion_details(event_id: str) -> dict[str, dict[str, int]]:
        """
        Get detailed completion counts by pillar.
        
        Returns:
            Dict of {pillar: {total: X, verified: Y}}
        """
        requirements_response = supabase.table("requirements")\
            .select("pillar, status")\
            .eq("event_id", event_id)\
            .execute()
        
        requirements = requirements_response.data
        details = {}
        
        for pillar in AccessibilityPillar:
            pillar_reqs = [r for r in requirements if r["pillar"] == pillar.value]
            verified = sum(1 for r in pillar_reqs if r["status"] == RequirementStatus.VERIFIED.value)
            
            details[pillar.value] = {
                "total": len(pillar_reqs),
                "verified": verified,
            }
        
        return details
    
    @staticmethod
    async def _get_feedback_stats(event_id: str) -> dict:
        """
        Get feedback statistics for an event.
        
        Returns:
            Dict with average_rating and total feedback count
        """
        try:
            feedback_response = supabase.table("feedback")\
                .select("rating")\
                .eq("event_id", event_id)\
                .execute()
            
            feedback_list = feedback_response.data
            
            if not feedback_list:
                return {"average_rating": None, "total": 0}
            
            total = len(feedback_list)
            average = sum(f["rating"] for f in feedback_list) / total
            
            return {
                "average_rating": round(average, 2),
                "total": total,
            }
        
        except Exception as e:
            print(f"Error fetching feedback stats: {str(e)}")
            return {"average_rating": None, "total": 0}
