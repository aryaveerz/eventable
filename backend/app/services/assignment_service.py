"""
Assignment service for volunteer task assignment management.

This service handles assigning requirements to volunteers, tracking assignment
status, and providing volunteers with their task dashboards.
"""

from typing import List
from datetime import datetime
from app.database import supabase
from app.models.assignment import (
    AssignmentCreate,
    AssignmentUpdateStatus,
    AssignmentResponse,
    AssignmentWithDetails,
    MyTasksResponse,
    AssignmentSummary,
)
from app.models.user import UserResponse
from app.services.requirement_service import RequirementService
from app.utils.enums import AssignmentStatus, RequirementStatus, UserRole
from app.utils.exceptions import (
    ResourceNotFoundError,
    ValidationError,
    AuthorizationError,
    DatabaseError,
)
from app.utils.validators import validate_uuid


class AssignmentService:
    """Service class for assignment operations."""
    
    @staticmethod
    async def create_assignment(
        requirement_id: str,
        assignment_data: AssignmentCreate,
        user: UserResponse
    ) -> AssignmentResponse:
        """
        Assign a requirement to a volunteer.
        
        Business rules:
        - Only admins can create assignments
        - Volunteer must exist and belong to same organization
        - Requirement cannot already be assigned to this volunteer
        - Requirement status changes to IN_PROGRESS
        
        Args:
            requirement_id: Requirement UUID
            assignment_data: Assignment creation data
            user: Authenticated admin
        
        Returns:
            Created assignment
        
        Raises:
            ValidationError: Volunteer invalid or duplicate assignment
            ResourceNotFoundError: Requirement or volunteer not found
        """
        try:
            # Verify requirement exists and user has access
            requirement = await RequirementService.get_requirement(requirement_id, user)
            
            # Verify volunteer exists and belongs to same organization
            volunteer_response = supabase.table("profiles")\
                .select("*")\
                .eq("id", assignment_data.volunteer_id)\
                .eq("role", UserRole.VOLUNTEER.value)\
                .single()\
                .execute()
            
            if not volunteer_response.data:
                raise ValidationError(
                    "Volunteer not found or not a volunteer role"
                )
            
            volunteer = volunteer_response.data
            
            # Verify same organization
            if volunteer.get("organization_id") != user.organization_id:
                raise ValidationError(
                    "Cannot assign to volunteer from different organization"
                )
            
            # Check for existing active assignment
            existing = supabase.table("assignments")\
                .select("*")\
                .eq("requirement_id", requirement_id)\
                .eq("volunteer_id", assignment_data.volunteer_id)\
                .in_("status", [
                    AssignmentStatus.ASSIGNED.value,
                    AssignmentStatus.IN_PROGRESS.value
                ])\
                .execute()
            
            if existing.data:
                raise ValidationError(
                    "Requirement already assigned to this volunteer"
                )
            
            # Prepare insert data
            insert_data = {
                "requirement_id": requirement_id,
                "volunteer_id": assignment_data.volunteer_id,
                "status": AssignmentStatus.ASSIGNED.value,
                "assigned_at": datetime.utcnow().isoformat(),
                "created_at": datetime.utcnow().isoformat(),
                "updated_at": datetime.utcnow().isoformat(),
            }
            
            # Insert assignment
            response = supabase.table("assignments").insert(insert_data).execute()
            
            if not response.data:
                raise DatabaseError("Failed to create assignment")
            
            # Update requirement status to IN_PROGRESS
            supabase.table("requirements")\
                .update({
                    "status": RequirementStatus.IN_PROGRESS.value,
                    "updated_at": datetime.utcnow().isoformat()
                })\
                .eq("id", requirement_id)\
                .execute()
            
            return AssignmentResponse(**response.data[0])
        
        except (ResourceNotFoundError, ValidationError, DatabaseError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to create assignment: {str(e)}")
    
    @staticmethod
    async def get_assignment(
        assignment_id: str,
        user: UserResponse
    ) -> AssignmentResponse:
        """
        Get assignment by ID with access check.
        
        Access rules:
        - Admins: Can see all assignments in their organization
        - Volunteers: Can only see their own assignments
        
        Args:
            assignment_id: Assignment UUID
            user: Authenticated user
        
        Returns:
            Assignment data
        """
        try:
            validate_uuid(assignment_id, "assignment_id")
            response = supabase.table("assignments")\
                .select("*")\
                .eq("id", assignment_id)\
                .single()\
                .execute()
            
            if not response.data:
                raise ResourceNotFoundError("Assignment", assignment_id)
            
            assignment_data = response.data
            
            # Volunteers can only see their own assignments
            if user.role == UserRole.VOLUNTEER:
                if assignment_data["volunteer_id"] != user.id:
                    raise AuthorizationError(
                        "You can only view your own assignments"
                    )
            
            # For admins, verify requirement belongs to their event
            if user.role == UserRole.ADMIN:
                requirement = await RequirementService.get_requirement(
                    assignment_data["requirement_id"],
                    user
                )
            
            return AssignmentResponse(**assignment_data)
        
        except (ResourceNotFoundError, AuthorizationError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to fetch assignment: {str(e)}")
    
    @staticmethod
    async def list_assignments(
        user: UserResponse,
        requirement_id: str = None,
        event_id: str = None
    ) -> List[AssignmentResponse]:
        """
        List assignments with optional filters.
        
        Args:
            user: Authenticated user
            requirement_id: Optional requirement filter
            event_id: Optional event filter
        
        Returns:
            List of assignments
        """
        try:
            query = supabase.table("assignments").select("*")
            
            # Volunteers see only their assignments
            if user.role == UserRole.VOLUNTEER:
                query = query.eq("volunteer_id", user.id)
            elif user.organization_id:
                # Scope admin assignment listing to their organization's events
                events_resp = supabase.table("events")\
                    .select("id")\
                    .eq("organization_id", user.organization_id)\
                    .execute()
                org_event_ids = [e["id"] for e in events_resp.data]
                if not org_event_ids:
                    return []
                reqs_resp = supabase.table("requirements")\
                    .select("id")\
                    .in_("event_id", org_event_ids)\
                    .execute()
                org_req_ids = [r["id"] for r in reqs_resp.data]
                if not org_req_ids:
                    return []
                query = query.in_("requirement_id", org_req_ids)
            
            if requirement_id:
                validate_uuid(requirement_id, "requirement_id")
                query = query.eq("requirement_id", requirement_id)
            
            # Order by assigned date (newest first)
            query = query.order("assigned_at", desc=True)
            
            response = query.execute()
            
            return [AssignmentResponse(**assignment) for assignment in response.data]
        
        except (ResourceNotFoundError, ValidationError, AuthorizationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to list assignments: {str(e)}")
    
    @staticmethod
    async def get_my_tasks(user: UserResponse) -> MyTasksResponse:
        """
        Get volunteer's task dashboard grouped by status.
        
        Returns tasks with full context (requirement, zone, event details)
        grouped into assigned, in_progress, and completed categories.
        
        Args:
            user: Authenticated volunteer
        
        Returns:
            Task dashboard data
        """
        try:
            # Build query with all needed joins
            response = supabase.table("assignments")\
                .select("""
                    *,
                    requirements!inner(
                        *,
                        zones!inner(*),
                        events!inner(*)
                    )
                """)\
                .eq("volunteer_id", user.id)\
                .order("assigned_at", desc=True)\
                .execute()
            
            # Transform and group by status
            assigned_tasks = []
            in_progress_tasks = []
            completed_tasks = []
            
            for assignment in response.data:
                # Extract nested data
                requirement = assignment.get("requirements", {})
                zone = requirement.get("zones", {})
                event = requirement.get("events", {})
                
                # Build task detail
                task = AssignmentWithDetails(
                    # Assignment fields
                    id=assignment["id"],
                    requirement_id=assignment["requirement_id"],
                    volunteer_id=assignment["volunteer_id"],
                    status=assignment["status"],
                    assigned_at=assignment["assigned_at"],
                    completed_at=assignment.get("completed_at"),
                    created_at=assignment["created_at"],
                    updated_at=assignment["updated_at"],
                    # Requirement fields
                    requirement_pillar=requirement.get("pillar"),
                    requirement_type=requirement.get("requirement_type"),
                    requirement_target_value=requirement.get("target_value"),
                    requirement_criticality=requirement.get("criticality"),
                    requirement_status=requirement.get("status"),
                    # Zone fields
                    zone_id=zone.get("id"),
                    zone_name=zone.get("name"),
                    zone_type=zone.get("zone_type"),
                    # Event fields
                    event_id=event.get("id"),
                    event_title=event.get("title"),
                    event_start_date=event.get("start_date"),
                    event_location=event.get("location"),
                    # Volunteer fields (not needed for own tasks)
                    volunteer_name=user.full_name,
                    volunteer_email=user.email,
                )
                
                # Group by status
                if task.status == AssignmentStatus.ASSIGNED:
                    assigned_tasks.append(task)
                elif task.status == AssignmentStatus.IN_PROGRESS:
                    in_progress_tasks.append(task)
                elif task.status == AssignmentStatus.COMPLETED:
                    completed_tasks.append(task)
            
            total_tasks = len(response.data)
            pending_tasks = len(assigned_tasks) + len(in_progress_tasks)
            
            return MyTasksResponse(
                assigned=assigned_tasks,
                in_progress=in_progress_tasks,
                completed=completed_tasks,
                total_tasks=total_tasks,
                pending_tasks=pending_tasks
            )
        
        except Exception as e:
            raise DatabaseError(f"Failed to fetch tasks: {str(e)}")
    
    @staticmethod
    async def update_assignment_status(
        assignment_id: str,
        status_data: AssignmentUpdateStatus,
        user: UserResponse
    ) -> AssignmentResponse:
        """
        Update assignment status.
        
        Status transitions:
        - ASSIGNED → IN_PROGRESS (volunteer starts work)
        - IN_PROGRESS → COMPLETED (after verification submitted)
        - Any → CANCELLED (admin override)
        
        Args:
            assignment_id: Assignment UUID
            status_data: New status
            user: Authenticated user (volunteer or admin)
        
        Returns:
            Updated assignment
        
        Raises:
            ValidationError: Invalid status transition
        """
        try:
            # Get assignment
            assignment = await AssignmentService.get_assignment(assignment_id, user)
            
            # Validate status transition
            current_status = assignment.status
            new_status = status_data.status
            
            # Define valid transitions
            valid_transitions = {
                AssignmentStatus.ASSIGNED: [
                    AssignmentStatus.IN_PROGRESS,
                    AssignmentStatus.CANCELLED
                ],
                AssignmentStatus.IN_PROGRESS: [
                    AssignmentStatus.COMPLETED,
                    AssignmentStatus.CANCELLED
                ],
                AssignmentStatus.COMPLETED: [
                    AssignmentStatus.CANCELLED  # Only admins
                ],
            }
            
            if new_status not in valid_transitions.get(current_status, []):
                raise ValidationError(
                    f"Cannot transition from {current_status.value} to {new_status.value}"
                )
            
            # Prepare update data
            update_data = {
                "status": new_status.value,
                "updated_at": datetime.utcnow().isoformat()
            }
            
            # Set completed_at if transitioning to COMPLETED
            if new_status == AssignmentStatus.COMPLETED:
                update_data["completed_at"] = datetime.utcnow().isoformat()
            
            # Update assignment
            response = supabase.table("assignments")\
                .update(update_data)\
                .eq("id", assignment_id)\
                .execute()
            
            if not response.data:
                raise DatabaseError("Failed to update assignment")
            
            return AssignmentResponse(**response.data[0])
        
        except (ResourceNotFoundError, ValidationError, AuthorizationError, DatabaseError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to update assignment status: {str(e)}")
    
    @staticmethod
    async def cancel_assignment(
        assignment_id: str,
        user: UserResponse
    ) -> AssignmentResponse:
        """
        Cancel an assignment (admin only).
        
        Args:
            assignment_id: Assignment UUID
            user: Authenticated admin
        
        Returns:
            Cancelled assignment
        """
        try:
            return await AssignmentService.update_assignment_status(
                assignment_id,
                AssignmentUpdateStatus(status=AssignmentStatus.CANCELLED),
                user
            )
        except Exception:
            raise
    
    @staticmethod
    async def get_assignment_summary(
        event_id: str,
        user: UserResponse
    ) -> AssignmentSummary:
        """
        Get assignment statistics for an event.
        
        Provides counts by status and volunteer for admin dashboards.
        
        Args:
            event_id: Event UUID
            user: Authenticated admin
        
        Returns:
            Assignment summary
        """
        try:
            # Get all requirements for event
            requirements = await RequirementService.list_requirements(event_id, user)
            requirement_ids = [r.id for r in requirements]
            
            if not requirement_ids:
                return AssignmentSummary(
                    total_assignments=0,
                    assigned=0,
                    in_progress=0,
                    completed=0,
                    cancelled=0,
                    by_volunteer={},
                    completion_rate=0.0
                )
            
            # Get all assignments for these requirements
            response = supabase.table("assignments")\
                .select("*, profiles!inner(full_name)")\
                .in_("requirement_id", requirement_ids)\
                .execute()
            
            assignments = response.data
            
            # Calculate counts
            total = len(assignments)
            assigned = sum(1 for a in assignments if a["status"] == AssignmentStatus.ASSIGNED.value)
            in_progress = sum(1 for a in assignments if a["status"] == AssignmentStatus.IN_PROGRESS.value)
            completed = sum(1 for a in assignments if a["status"] == AssignmentStatus.COMPLETED.value)
            cancelled = sum(1 for a in assignments if a["status"] == AssignmentStatus.CANCELLED.value)
            
            # Count by volunteer
            by_volunteer = {}
            for assignment in assignments:
                volunteer_name = assignment.get("profiles", {}).get("full_name", "Unknown")
                by_volunteer[volunteer_name] = by_volunteer.get(volunteer_name, 0) + 1
            
            # Calculate completion rate
            completion_rate = (completed / total * 100) if total > 0 else 0.0
            
            return AssignmentSummary(
                total_assignments=total,
                assigned=assigned,
                in_progress=in_progress,
                completed=completed,
                cancelled=cancelled,
                by_volunteer=by_volunteer,
                completion_rate=round(completion_rate, 2)
            )
        
        except (ResourceNotFoundError, ValidationError, AuthorizationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to generate assignment summary: {str(e)}")
