"""
Issue service for accessibility issue tracking and management.

Issues are automatically created when verifications result in FAIL or PARTIAL.
This service handles issue retrieval, updates, and provides summary statistics
for tracking remediation progress.
"""

from typing import List, Optional
from datetime import datetime
from app.database import supabase
from app.models.issue import (
    IssueUpdate,
    IssueResponse,
    IssueWithDetails,
    IssueSummary,
)
from app.models.user import UserResponse
from app.services.event_service import EventService
from app.utils.enums import IssueSeverity, IssueStatus, AccessibilityPillar
from app.utils.exceptions import (
    ResourceNotFoundError,
    ValidationError,
    DatabaseError,
)


class IssueService:
    """Service class for issue operations."""
    
    @staticmethod
    async def get_issue(
        issue_id: str,
        user: UserResponse
    ) -> IssueResponse:
        """
        Get issue by ID with access check.
        
        Args:
            issue_id: Issue UUID
            user: Authenticated user
        
        Returns:
            Issue data
        """
        try:
            response = supabase.table("issues")\
                .select("*")\
                .eq("id", issue_id)\
                .single()\
                .execute()
            
            if not response.data:
                raise ResourceNotFoundError("Issue", issue_id)
            
            issue_data = response.data
            
            # Verify user has access to the event (via requirement)
            requirement_response = supabase.table("requirements")\
                .select("event_id")\
                .eq("id", issue_data["requirement_id"])\
                .single()\
                .execute()
            
            if requirement_response.data:
                await EventService.get_event(
                    requirement_response.data["event_id"],
                    user
                )
            
            return IssueResponse(**issue_data)
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to fetch issue: {str(e)}")
    
    @staticmethod
    async def list_issues(
        event_id: str,
        user: UserResponse,
        severity: Optional[IssueSeverity] = None,
        status: Optional[IssueStatus] = None,
        pillar: Optional[AccessibilityPillar] = None
    ) -> List[IssueResponse]:
        """
        List issues for an event with optional filters.
        
        Args:
            event_id: Event UUID
            user: Authenticated user
            severity: Optional severity filter
            status: Optional status filter
            pillar: Optional pillar filter
        
        Returns:
            List of issues
        """
        try:
            # Verify user has access to event
            await EventService.get_event(event_id, user)
            
            # Get all requirements for event
            requirements_response = supabase.table("requirements")\
                .select("id, pillar")\
                .eq("event_id", event_id)\
                .execute()
            
            requirement_ids = [r["id"] for r in requirements_response.data]
            
            if not requirement_ids:
                return []
            
            # Filter by pillar if specified
            if pillar:
                requirement_ids = [
                    r["id"] for r in requirements_response.data
                    if r["pillar"] == pillar.value
                ]
            
            # Build query
            query = supabase.table("issues")\
                .select("*")\
                .in_("requirement_id", requirement_ids)
            
            # Apply filters
            if severity:
                query = query.eq("severity", severity.value)
            
            if status:
                query = query.eq("status", status.value)
            
            # Order by severity (CRITICAL first) then creation date
            query = query.order("severity").order("created_at", desc=True)
            
            response = query.execute()
            
            return [IssueResponse(**issue) for issue in response.data]
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to list issues: {str(e)}")
    
    @staticmethod
    async def list_issues_with_details(
        event_id: str,
        user: UserResponse,
        severity: Optional[IssueSeverity] = None,
        status: Optional[IssueStatus] = None
    ) -> List[IssueWithDetails]:
        """
        List issues with full context (requirement, zone, event, verification).
        
        Used for admin issue tracking dashboards.
        
        Args:
            event_id: Event UUID
            user: Authenticated user
            severity: Optional severity filter
            status: Optional status filter
        
        Returns:
            List of issues with details
        """
        try:
            # Verify access
            event = await EventService.get_event(event_id, user)
            
            # Build complex query with joins
            query = supabase.table("issues")\
                .select("""
                    *,
                    requirements!inner(
                        *,
                        zones!inner(*)
                    ),
                    verifications!inner(
                        *,
                        profiles!inner(full_name)
                    )
                """)
            
            # Filter by event (via requirements)
            requirements_response = supabase.table("requirements")\
                .select("id")\
                .eq("event_id", event_id)\
                .execute()
            
            requirement_ids = [r["id"] for r in requirements_response.data]
            
            if not requirement_ids:
                return []
            
            query = query.in_("requirement_id", requirement_ids)
            
            # Apply filters
            if severity:
                query = query.eq("severity", severity.value)
            
            if status:
                query = query.eq("status", status.value)
            
            # Order by severity
            query = query.order("severity").order("created_at", desc=True)
            
            response = query.execute()
            
            # Transform data
            issues_with_details = []
            for issue in response.data:
                # Extract nested data
                requirement = issue.get("requirements", {})
                zone = requirement.get("zones", {})
                verification = issue.get("verifications", {})
                volunteer = verification.get("profiles", {})
                
                # Remove nested objects
                issue_copy = {k: v for k, v in issue.items() 
                             if k not in ["requirements", "verifications"]}
                
                issue_detail = IssueWithDetails(
                    **issue_copy,
                    # Requirement details
                    requirement_pillar=requirement.get("pillar"),
                    requirement_type=requirement.get("requirement_type"),
                    requirement_criticality=requirement.get("criticality"),
                    # Zone details
                    zone_id=zone.get("id"),
                    zone_name=zone.get("name"),
                    zone_type=zone.get("zone_type"),
                    # Event details
                    event_id=event_id,
                    event_title=event.title,
                    event_start_date=event.start_date,
                    # Verification details
                    verification_result=verification.get("result"),
                    verification_notes=verification.get("notes", ""),
                    verification_photo_url=verification.get("photo_url"),
                    verified_by_name=volunteer.get("full_name", "Unknown"),
                    verified_at=verification.get("verified_at")
                )
                
                issues_with_details.append(issue_detail)
            
            return issues_with_details
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to list issues with details: {str(e)}")
    
    @staticmethod
    async def update_issue(
        issue_id: str,
        issue_data: IssueUpdate,
        user: UserResponse
    ) -> IssueResponse:
        """
        Update issue fields (typically status as work progresses).
        
        Args:
            issue_id: Issue UUID
            issue_data: Fields to update
            user: Authenticated admin
        
        Returns:
            Updated issue
        """
        try:
            # Verify issue exists and user has access
            existing_issue = await IssueService.get_issue(issue_id, user)
            
            # Prepare update data
            update_data = {
                k: v.value if hasattr(v, 'value') else v
                for k, v in issue_data.model_dump().items()
                if v is not None
            }
            
            if not update_data:
                return existing_issue
            
            # Add updated timestamp
            update_data["updated_at"] = datetime.utcnow().isoformat()
            
            # Update in database
            response = supabase.table("issues")\
                .update(update_data)\
                .eq("id", issue_id)\
                .execute()
            
            if not response.data:
                raise DatabaseError("Failed to update issue")
            
            return IssueResponse(**response.data[0])
        
        except (ResourceNotFoundError, ValidationError, DatabaseError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to update issue: {str(e)}")
    
    @staticmethod
    async def get_issue_summary(
        event_id: str,
        user: UserResponse
    ) -> IssueSummary:
        """
        Get issue statistics for an event.
        
        Provides counts by severity, status, and pillar for dashboards.
        
        Args:
            event_id: Event UUID
            user: Authenticated user
        
        Returns:
            Issue summary
        """
        try:
            # Get all issues for event
            issues = await IssueService.list_issues(event_id, user)
            
            # Calculate counts
            total = len(issues)
            open_count = sum(1 for i in issues if i.status == IssueStatus.OPEN)
            in_progress = sum(1 for i in issues if i.status == IssueStatus.IN_PROGRESS)
            resolved = sum(1 for i in issues if i.status == IssueStatus.RESOLVED)
            closed = sum(1 for i in issues if i.status == IssueStatus.CLOSED)
            
            # Count by severity
            by_severity = {}
            for severity in IssueSeverity:
                by_severity[severity.value] = sum(
                    1 for i in issues if i.severity == severity
                )
            
            # Count by pillar
            by_pillar = {}
            
            # Get requirement pillars for issues
            if issues:
                requirement_ids = [i.requirement_id for i in issues]
                requirements_response = supabase.table("requirements")\
                    .select("id, pillar")\
                    .in_("id", requirement_ids)\
                    .execute()
                
                req_pillar_map = {
                    r["id"]: r["pillar"]
                    for r in requirements_response.data
                }
                
                for pillar in AccessibilityPillar:
                    by_pillar[pillar.value] = sum(
                        1 for i in issues
                        if req_pillar_map.get(i.requirement_id) == pillar.value
                    )
            else:
                for pillar in AccessibilityPillar:
                    by_pillar[pillar.value] = 0
            
            # Count critical open issues
            critical_open = sum(
                1 for i in issues
                if i.severity == IssueSeverity.CRITICAL and i.status == IssueStatus.OPEN
            )
            
            # Calculate resolution rate
            resolution_rate = (resolved / total * 100) if total > 0 else 0.0
            
            return IssueSummary(
                total_issues=total,
                open=open_count,
                in_progress=in_progress,
                resolved=resolved,
                closed=closed,
                by_severity=by_severity,
                by_pillar=by_pillar,
                critical_open=critical_open,
                resolution_rate=round(resolution_rate, 2)
            )
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to generate issue summary: {str(e)}")
