"""
Requirement service for accessibility requirement management.

This service handles the creation, retrieval, and management of accessibility
requirements. It enforces the 4-pillar framework and validates requirement
types against their pillars.
"""

from typing import List, Optional
from datetime import datetime
from app.database import supabase
from app.models.requirement import (
    RequirementCreate,
    RequirementUpdate,
    RequirementResponse,
    RequirementWithDetails,
    RequirementSummary,
    validate_requirement_type,
)
from app.models.user import UserResponse
from app.services.event_service import EventService
from app.services.zone_service import ZoneService
from app.utils.enums import (
    AccessibilityPillar,
    RequirementStatus,
    RequirementCriticality,
)
from app.utils.exceptions import (
    ResourceNotFoundError,
    ValidationError,
    DatabaseError,
)


class RequirementService:
    """Service class for requirement operations."""
    
    @staticmethod
    async def create_requirement(
        event_id: str,
        requirement_data: RequirementCreate,
        user: UserResponse
    ) -> RequirementResponse:
        """
        Create a new accessibility requirement for an event.
        
        Business rules:
        - Requirement type must match the pillar (e.g., wheelchair_ramp is VENUE only)
        - Zone must belong to the specified event
        - User must have access to the event
        - Initial status is always PENDING
        
        Args:
            event_id: Event UUID
            requirement_data: Requirement creation data
            user: Authenticated admin
        
        Returns:
            Created requirement
        
        Raises:
            ValidationError: Invalid pillar/type combination or zone mismatch
            ResourceNotFoundError: Event or zone not found
        """
        try:
            # Verify user has access to event
            await EventService.get_event(event_id, user)
            
            # Verify zone exists and belongs to this event
            zone = await ZoneService.get_zone(requirement_data.zone_id, user)
            if zone.event_id != event_id:
                raise ValidationError(
                    "Zone must belong to the specified event"
                )
            
            # Validate requirement type matches pillar
            if not validate_requirement_type(
                requirement_data.pillar.value,
                requirement_data.requirement_type
            ):
                raise ValidationError(
                    f"Requirement type '{requirement_data.requirement_type}' "
                    f"is not valid for pillar '{requirement_data.pillar.value}'"
                )
            
            # Prepare insert data
            insert_data = {
                **requirement_data.model_dump(),
                "event_id": event_id,
                "pillar": requirement_data.pillar.value,
                "criticality": requirement_data.criticality.value,
                "status": RequirementStatus.PENDING.value,
                "created_at": datetime.utcnow().isoformat(),
                "updated_at": datetime.utcnow().isoformat(),
            }
            
            # Insert into database
            response = supabase.table("requirements").insert(insert_data).execute()
            
            if not response.data:
                raise DatabaseError("Failed to create requirement")
            
            return RequirementResponse(**response.data[0])
        
        except (ResourceNotFoundError, ValidationError, DatabaseError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to create requirement: {str(e)}")
    
    @staticmethod
    async def get_requirement(
        requirement_id: str,
        user: UserResponse
    ) -> RequirementResponse:
        """
        Get requirement by ID with access check.
        
        Verifies user has access to the event this requirement belongs to.
        
        Args:
            requirement_id: Requirement UUID
            user: Authenticated user
        
        Returns:
            Requirement data
        """
        try:
            # Get requirement
            response = supabase.table("requirements")\
                .select("*")\
                .eq("id", requirement_id)\
                .single()\
                .execute()
            
            if not response.data:
                raise ResourceNotFoundError("Requirement", requirement_id)
            
            requirement_data = response.data
            
            # Verify user has access to the event
            await EventService.get_event(requirement_data["event_id"], user)
            
            return RequirementResponse(**requirement_data)
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to fetch requirement: {str(e)}")
    
    @staticmethod
    async def list_requirements(
        event_id: str,
        user: UserResponse,
        pillar: Optional[AccessibilityPillar] = None,
        status: Optional[RequirementStatus] = None,
        zone_id: Optional[str] = None
    ) -> List[RequirementResponse]:
        """
        List requirements for an event with optional filters.
        
        Filtering options:
        - pillar: Filter by accessibility pillar
        - status: Filter by verification status
        - zone_id: Filter by specific zone
        
        Args:
            event_id: Event UUID
            user: Authenticated user
            pillar: Optional pillar filter
            status: Optional status filter
            zone_id: Optional zone filter
        
        Returns:
            List of requirements
        """
        try:
            # Verify user has access to event
            await EventService.get_event(event_id, user)
            
            # Build query
            query = supabase.table("requirements")\
                .select("*")\
                .eq("event_id", event_id)
            
            # Apply filters
            if pillar:
                query = query.eq("pillar", pillar.value)
            
            if status:
                query = query.eq("status", status.value)
            
            if zone_id:
                query = query.eq("zone_id", zone_id)
            
            # Order by criticality (REQUIRED first) then creation date
            query = query.order("criticality").order("created_at")
            
            response = query.execute()
            
            return [RequirementResponse(**req) for req in response.data]
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to list requirements: {str(e)}")
    
    @staticmethod
    async def list_requirements_with_details(
        event_id: str,
        user: UserResponse,
        pillar: Optional[AccessibilityPillar] = None
    ) -> List[RequirementWithDetails]:
        """
        List requirements with zone and assignment details.
        
        Returns enriched data including zone names and assignment status.
        Used for admin dashboards and detailed views.
        
        Args:
            event_id: Event UUID
            user: Authenticated user
            pillar: Optional pillar filter
        
        Returns:
            List of requirements with details
        """
        try:
            # Verify access
            await EventService.get_event(event_id, user)
            
            # Build query with joins
            query = supabase.table("requirements")\
                .select("""
                    *,
                    zones!inner(name),
                    assignments(volunteer_id, status, profiles!inner(full_name))
                """)\
                .eq("event_id", event_id)
            
            if pillar:
                query = query.eq("pillar", pillar.value)
            
            response = query.execute()
            
            # Transform data
            requirements_with_details = []
            for req in response.data:
                # Extract zone name
                zone_name = req.get("zones", {}).get("name") if req.get("zones") else None
                
                # Extract assignment info (most recent assignment)
                assignments = req.get("assignments", [])
                assigned_to = None
                assigned_volunteer_name = None
                assignment_status = None
                
                if assignments:
                    latest_assignment = assignments[0]
                    assigned_to = latest_assignment.get("volunteer_id")
                    assignment_status = latest_assignment.get("status")
                    
                    profiles = latest_assignment.get("profiles")
                    if profiles:
                        assigned_volunteer_name = profiles.get("full_name")
                
                # Remove nested data before creating response
                req_copy = {k: v for k, v in req.items() if k not in ["zones", "assignments"]}
                
                requirement_with_details = RequirementWithDetails(
                    **req_copy,
                    zone_name=zone_name,
                    assigned_to=assigned_to,
                    assigned_volunteer_name=assigned_volunteer_name,
                    assignment_status=assignment_status
                )
                
                requirements_with_details.append(requirement_with_details)
            
            return requirements_with_details
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to list requirements with details: {str(e)}")
    
    @staticmethod
    async def update_requirement(
        requirement_id: str,
        requirement_data: RequirementUpdate,
        user: UserResponse
    ) -> RequirementResponse:
        """
        Update requirement fields.
        
        Only updates non-None fields (PATCH semantics).
        
        Args:
            requirement_id: Requirement UUID
            requirement_data: Fields to update
            user: Authenticated admin
        
        Returns:
            Updated requirement
        """
        try:
            # Verify requirement exists and user has access
            existing_requirement = await RequirementService.get_requirement(
                requirement_id,
                user
            )
            
            # Prepare update data
            update_data = {
                k: v.value if hasattr(v, 'value') else v
                for k, v in requirement_data.model_dump().items()
                if v is not None
            }
            
            if not update_data:
                return existing_requirement
            
            # Add updated timestamp
            update_data["updated_at"] = datetime.utcnow().isoformat()
            
            # Update in database
            response = supabase.table("requirements")\
                .update(update_data)\
                .eq("id", requirement_id)\
                .execute()
            
            if not response.data:
                raise DatabaseError("Failed to update requirement")
            
            return RequirementResponse(**response.data[0])
        
        except (ResourceNotFoundError, ValidationError, DatabaseError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to update requirement: {str(e)}")
    
    @staticmethod
    async def delete_requirement(
        requirement_id: str,
        user: UserResponse
    ) -> None:
        """
        Delete a requirement and all related assignments.
        
        Cascade deletes assignments and verifications via database constraints.
        
        Args:
            requirement_id: Requirement UUID
            user: Authenticated admin
        """
        try:
            # Verify requirement exists and user has access
            await RequirementService.get_requirement(requirement_id, user)
            
            # Delete from database
            supabase.table("requirements").delete().eq("id", requirement_id).execute()
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to delete requirement: {str(e)}")
    
    @staticmethod
    async def get_requirements_summary(
        event_id: str,
        user: UserResponse
    ) -> RequirementSummary:
        """
        Get summary statistics for event requirements.
        
        Provides counts by status, pillar, and criticality for dashboards.
        
        Args:
            event_id: Event UUID
            user: Authenticated user
        
        Returns:
            Summary statistics
        """
        try:
            # Get all requirements for event
            requirements = await RequirementService.list_requirements(event_id, user)
            
            # Calculate counts
            total = len(requirements)
            pending = sum(1 for r in requirements if r.status == RequirementStatus.PENDING)
            in_progress = sum(1 for r in requirements if r.status == RequirementStatus.IN_PROGRESS)
            verified = sum(1 for r in requirements if r.status == RequirementStatus.VERIFIED)
            failed = sum(1 for r in requirements if r.status == RequirementStatus.FAILED)
            not_applicable = sum(1 for r in requirements if r.status == RequirementStatus.NOT_APPLICABLE)
            
            # Count by pillar
            by_pillar = {}
            for pillar in AccessibilityPillar:
                by_pillar[pillar.value] = sum(
                    1 for r in requirements if r.pillar == pillar
                )
            
            # Count by criticality
            by_criticality = {}
            for criticality in RequirementCriticality:
                by_criticality[criticality.value] = sum(
                    1 for r in requirements if r.criticality == criticality
                )
            
            return RequirementSummary(
                total=total,
                pending=pending,
                in_progress=in_progress,
                verified=verified,
                failed=failed,
                not_applicable=not_applicable,
                by_pillar=by_pillar,
                by_criticality=by_criticality
            )
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to generate requirements summary: {str(e)}")
