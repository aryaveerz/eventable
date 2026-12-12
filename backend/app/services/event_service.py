"""
Event service for event management business logic.

This service handles all event-related operations: creation, retrieval,
updates, deletion, and publishing. It enforces business rules and handles
multi-tenant data isolation.
"""

from typing import List, Optional
from datetime import datetime
from app.database import supabase
from app.models.event import EventCreate, EventUpdate, EventResponse, EventWithStats
from app.models.user import UserResponse
from app.utils.enums import EventStatus
from app.utils.exceptions import (
    ResourceNotFoundError,
    ValidationError,
    AuthorizationError,
    DatabaseError,
)
from app.utils.validators import validate_uuid


class EventService:
    """Service class for event operations."""
    
    @staticmethod
    async def create_event(
        event_data: EventCreate,
        user: UserResponse
    ) -> EventResponse:
        """
        Create a new event in DRAFT status.
        
        Business rules:
        - Event is associated with user's organization
        - Initial status is always DRAFT
        - created_by is set to current user
        
        Args:
            event_data: Event creation data
            user: Authenticated user (must be ADMIN)
        
        Returns:
            Created event with generated ID and timestamps
        """
        try:
            # Prepare event data
            insert_data = {
                **event_data.model_dump(mode="json"),
                "organization_id": user.organization_id,
                "created_by": user.id,
                "status": EventStatus.DRAFT.value,
                "created_at": datetime.utcnow().isoformat(),
                "updated_at": datetime.utcnow().isoformat(),
            }
            
            # Insert into database
            response = supabase.table("events").insert(insert_data).execute()
            
            if not response.data:
                raise DatabaseError("Failed to create event")
            
            return EventResponse(**response.data[0])
        
        except Exception as e:
            if isinstance(e, (DatabaseError, ValidationError)):
                raise
            raise DatabaseError(f"Failed to create event: {str(e)}")
    
    @staticmethod
    async def get_event(event_id: str, user: UserResponse) -> EventResponse:
        """
        Get event by ID with organization access check.
        
        Access control:
        - Admins/Volunteers: Can see events in their organization
        - Public: Can only see PUBLISHED events (checked in routes)
        
        Args:
            event_id: Event UUID
            user: Authenticated user
        
        Returns:
            Event data
        
        Raises:
            ResourceNotFoundError: Event not found or access denied
        """
        try:
            validate_uuid(event_id, "event_id")
            # Build query
            query = supabase.table("events").select("*").eq("id", event_id)
            
            # Filter by organization for ADMIN and VOLUNTEER
            if user.organization_id:
                query = query.eq("organization_id", user.organization_id)
            
            response = query.single().execute()
            
            if not response.data:
                raise ResourceNotFoundError("Event", event_id)
            
            return EventResponse(**response.data)
        
        except (ResourceNotFoundError, ValidationError):
            raise
            raise DatabaseError(f"Failed to fetch event: {str(e)}")
    
    @staticmethod
    async def list_events(
        user: UserResponse,
        status: Optional[EventStatus] = None
    ) -> List[EventResponse]:
        """
        List all events for user's organization.
        
        Events are filtered by organization_id to enforce multi-tenant
        isolation. Optionally filter by status (e.g., only PUBLISHED).
        
        Args:
            user: Authenticated user
            status: Optional status filter
        
        Returns:
            List of events (newest first)
        """
        try:
            # Build query
            query = supabase.table("events").select("*")
            
            # Filter by organization
            if user.organization_id:
                query = query.eq("organization_id", user.organization_id)
            
            # Optional status filter
            if status:
                query = query.eq("status", status.value)
            
            # Order by creation date (newest first)
            query = query.order("created_at", desc=True)
            
            response = query.execute()
            
            return [EventResponse(**event) for event in response.data]
        
        except Exception as e:
            raise DatabaseError(f"Failed to list events: {str(e)}")
    
    @staticmethod
    async def update_event(
        event_id: str,
        event_data: EventUpdate,
        user: UserResponse
    ) -> EventResponse:
        """
        Update event fields.
        
        Only updates fields that are provided (not None). This allows
        PATCH semantics where clients update specific fields.
        
        Args:
            event_id: Event UUID
            event_data: Fields to update
            user: Authenticated user (must own event)
        
        Returns:
            Updated event
        
        Raises:
            ResourceNotFoundError: Event not found
            ValidationError: Invalid update data
        """
        try:
            # Verify event exists and user has access
            existing_event = await EventService.get_event(event_id, user)
            
            # Prepare update data (only non-None fields)
            update_data = {
                k: v for k, v in event_data.model_dump(mode="json").items()
                if v is not None
            }
            
            if not update_data:
                return existing_event
            
            # Add updated timestamp
            update_data["updated_at"] = datetime.utcnow().isoformat()
            
            # Update in database
            response = supabase.table("events")\
                .update(update_data)\
                .eq("id", event_id)\
                .execute()
            
            if not response.data:
                raise DatabaseError("Failed to update event")
            
            return EventResponse(**response.data[0])
        
        except (ResourceNotFoundError, ValidationError, DatabaseError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to update event: {str(e)}")
    
    @staticmethod
    async def delete_event(event_id: str, user: UserResponse) -> None:
        """
        Delete event and all related data.
        
        This is a hard delete. All related data (zones, requirements,
        assignments, verifications) are cascade deleted by database
        foreign key constraints.
        
        Args:
            event_id: Event UUID
            user: Authenticated user (must own event)
        
        Raises:
            ResourceNotFoundError: Event not found
        """
        try:
            # Verify event exists and user has access
            await EventService.get_event(event_id, user)
            
            # Delete from database
            supabase.table("events").delete().eq("id", event_id).execute()
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to delete event: {str(e)}")
    
    @staticmethod
    async def publish_event(event_id: str, user: UserResponse) -> EventResponse:
        """
        Publish an event (change status from DRAFT to PUBLISHED).
        
        Business rules:
        - Only DRAFT events can be published
        - Event must have at least one requirement (enforced in Phase 2)
        - Only admins can publish events
        
        Args:
            event_id: Event UUID
            user: Authenticated admin
        
        Returns:
            Updated event with PUBLISHED status
        
        Raises:
            ResourceNotFoundError: Event not found
            ValidationError: Event is not in DRAFT status
        """
        try:
            # Get event and verify access
            event = await EventService.get_event(event_id, user)
            
            # Verify event is in DRAFT status
            if event.status != EventStatus.DRAFT:
                raise ValidationError(
                    f"Only DRAFT events can be published. Current status: {event.status.value}"
                )

            # Update status to PUBLISHED
            update_data = {
                "status": EventStatus.PUBLISHED.value,
                "updated_at": datetime.utcnow().isoformat()
            }
            
            response = supabase.table("events")\
                .update(update_data)\
                .eq("id", event_id)\
                .execute()
            
            if not response.data:
                raise DatabaseError("Failed to publish event")
            
            return EventResponse(**response.data[0])
        
        except (ResourceNotFoundError, ValidationError, DatabaseError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to publish event: {str(e)}")
    
    @staticmethod
    async def get_event_with_stats(event_id: str, user: UserResponse) -> EventWithStats:
        """
        Get event with accessibility statistics.
        
        Calculates:
        - Total requirements for this event
        - Number of verified requirements (PASS or PARTIAL)
        - Accessibility score (percentage)
        
        Args:
            event_id: Event UUID
            user: Authenticated user
        
        Returns:
            Event with statistics
        """
        try:
            # Get base event
            event = await EventService.get_event(event_id, user)
            
            # Get requirements count
            requirements = supabase.table("requirements")\
                .select("id, status")\
                .eq("event_id", event_id)\
                .execute()
            
            total_requirements = len(requirements.data)
            
            # Count verified requirements (status = VERIFIED)
            verified_requirements = sum(
                1 for req in requirements.data
                if req.get("status") == "VERIFIED"
            )
            
            # Calculate score
            if total_requirements > 0:
                accessibility_score = int((verified_requirements / total_requirements) * 100)
            else:
                accessibility_score = 0
            
            # Build response
            event_dict = event.model_dump()
            event_dict["total_requirements"] = total_requirements
            event_dict["verified_requirements"] = verified_requirements
            event_dict["accessibility_score"] = accessibility_score
            
            return EventWithStats(**event_dict)
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to fetch event stats: {str(e)}")
