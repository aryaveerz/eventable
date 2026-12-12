"""
Issue Routes

API endpoints for issue tracking and resolution.

Endpoints:
- GET /events/{event_id}/issues - List issues for event with filters
- GET /issues/{issue_id} - Get issue details
- PUT /issues/{issue_id} - Update issue status and resolution
- GET /events/{event_id}/issues/summary - Get issue statistics for event

Business Logic:
- Issues are auto-created from failed verifications
- Issues can be manually updated by coordinators/admins
- Issues track resolution progress and notes
- Summary provides dashboard statistics
"""

from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from app.models.issue import (
    IssueResponse,
    IssueWithDetails,
    IssueSummary,
    IssueUpdate,
    IssueSeverity,
    IssueStatus,
)
from app.models.user import UserResponse
from app.services.issue_service import IssueService
from app.dependencies import get_current_user, get_current_admin
from app.utils.exceptions import EventAbleException


router = APIRouter(
    tags=["Issues"],
)


@router.get(
    "/events/{event_id}/issues",
    response_model=List[IssueWithDetails],
    summary="List issues for event",
    description=(
        "Get all issues for an event with optional filters. "
        "Issues are auto-created from failed verifications and can be manually managed."
    ),
)
async def list_event_issues(
    event_id: str,
    status_filter: Optional[IssueStatus] = Query(None, description="Filter by issue status"),
    severity_filter: Optional[IssueSeverity] = Query(None, description="Filter by severity"),
    current_user: UserResponse = Depends(get_current_user),
):
    """
    List issues for an event.
    
    Returns all issues with:
    - Issue details (description, severity, status)
    - Requirement info (pillar, type, criticality)
    - Zone info (name, type)
    - Event info (title, start date)
    - Verification result that triggered the issue
    - Volunteer name
    
    Optional filters:
    - status: Filter by issue status (OPEN, IN_PROGRESS, RESOLVED, CLOSED)
    - severity: Filter by severity (CRITICAL, HIGH, MEDIUM, LOW)
    
    Useful for:
    - Issue tracking dashboard
    - Problem area identification
    - Coordinator task management
    
    Args:
    - event_id: UUID of the event
    - status_filter: Optional status filter
    - severity_filter: Optional severity filter
    - current_user: Authenticated user
    
    Returns:
    - List of issues with full details
    
    Raises:
    - 404: Event not found
    """
    try:
        issues = await IssueService.list_issues_with_details(
            event_id=event_id,
            user=current_user,
            status=status_filter,
            severity=severity_filter,
        )
        return issues
    except EventAbleException:
        raise
    except Exception as e:
        error_msg = str(e).lower()
        if "not found" in error_msg:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=str(e),
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to fetch issues: {str(e)}",
            )


@router.get(
    "/issues/{issue_id}",
    response_model=IssueResponse,
    summary="Get issue details",
    description="Get detailed information about an issue.",
)
async def get_issue_details(
    issue_id: str,
    current_user: UserResponse = Depends(get_current_user),
):
    """
    Get issue details.
    
    Returns issue data:
    - Issue data (description, severity, status)
    - Requirement and verification IDs
    - Resolution notes and timestamps
    
    Args:
    - issue_id: UUID of the issue
    - current_user: Authenticated user
    
    Returns:
    - Issue data
    
    Raises:
    - 404: Issue not found
    """
    try:
        issue = await IssueService.get_issue(
            issue_id=issue_id,
            user=current_user,
        )
        return issue
    except EventAbleException:
        raise
    except Exception as e:
        error_msg = str(e).lower()
        if "not found" in error_msg:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=str(e),
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to fetch issue: {str(e)}",
            )


@router.put(
    "/issues/{issue_id}",
    response_model=IssueResponse,
    summary="Update issue status and resolution",
    description=(
        "Update issue status and add resolution notes. "
        "Typically used by coordinators to track issue resolution progress."
    ),
)
async def update_issue(
    issue_id: str,
    update_data: IssueUpdate,
    current_user: UserResponse = Depends(get_current_admin),
):
    """
    Update issue status and resolution.
    
    Allowed updates:
    - Change status (OPEN → IN_PROGRESS → RESOLVED → CLOSED)
    - Add resolution notes
    
    Status workflow:
    - OPEN: Issue created, not yet addressed
    - IN_PROGRESS: Someone is working on it
    - RESOLVED: Issue fixed, awaiting verification
    - CLOSED: Issue verified as resolved, no further action
    
    Args:
    - issue_id: UUID of the issue
    - update_data: Status and resolution notes
    - current_user: Authenticated user
    
    Returns:
    - Updated issue record
    
    Raises:
    - 404: Issue not found
    - 400: Invalid status transition
    """
    try:
        issue = await IssueService.update_issue(
            issue_id=issue_id,
            issue_data=update_data,
            user=current_user,
        )
        return issue
    except EventAbleException:
        raise
    except Exception as e:
        error_msg = str(e).lower()
        if "not found" in error_msg:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=str(e),
            )
        elif "validation" in error_msg or "invalid" in error_msg:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(e),
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to update issue: {str(e)}",
            )


@router.get(
    "/events/{event_id}/issues/summary",
    response_model=IssueSummary,
    summary="Get issue statistics for event",
    description=(
        "Get issue summary statistics for an event. "
        "Shows breakdown by status and severity."
    ),
)
async def get_event_issues_summary(
    event_id: str,
    current_user: UserResponse = Depends(get_current_user),
):
    """
    Get issue summary for event.
    
    Returns:
    - Total issues
    - Breakdown by status (open, in_progress, resolved, closed)
    - Breakdown by severity (critical, high, medium, low)
    - Breakdown by pillar
    - Critical open issues count
    - Resolution rate
    
    Useful for:
    - Event dashboard
    - Problem prioritization
    - Progress tracking
    - Coordinator decision-making
    
    Args:
    - event_id: UUID of the event
    - current_user: Authenticated user
    
    Returns:
    - Issue statistics and summary
    
    Raises:
    - 404: Event not found
    """
    try:
        summary = await IssueService.get_issue_summary(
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
                detail=str(e),
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to fetch issue summary: {str(e)}",
            )
