"""
Assignment and volunteer task management API endpoints.

These endpoints handle assigning requirements to volunteers and
providing volunteers with their task dashboards.
"""

from fastapi import APIRouter, Depends, status
from typing import List
from app.models.assignment import (
    AssignmentCreate,
    AssignmentUpdateStatus,
    AssignmentResponse,
    MyTasksResponse,
    AssignmentSummary,
)
from app.models.user import UserResponse
from app.services.assignment_service import AssignmentService
from app.dependencies import get_current_admin, get_current_volunteer, get_current_user


router = APIRouter(tags=["Assignments"])


@router.post(
    "/requirements/{requirement_id}/assign",
    response_model=AssignmentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Assign requirement to volunteer",
)
async def assign_requirement(
    requirement_id: str,
    assignment_data: AssignmentCreate,
    admin: UserResponse = Depends(get_current_admin)
) -> AssignmentResponse:
    """
    Assign an accessibility requirement to a volunteer for verification.
    
    **Authentication:** Required (Admin only)
    
    **Business Rules:**
    - Volunteer must exist and have VOLUNTEER role
    - Volunteer must be in same organization as admin
    - Requirement cannot already be assigned to this volunteer
    - Requirement status changes to IN_PROGRESS
    - Assignment status starts as ASSIGNED
    
    **Example Request:**
    ```json
    {
        "volunteer_id": "volunteer-uuid-here"
    }
    ```
    
    **Assignment Lifecycle:**
    1. **ASSIGNED**: Task given to volunteer
    2. **IN_PROGRESS**: Volunteer starts checking
    3. **COMPLETED**: Volunteer submits verification
    
    **What Happens:**
    - Assignment record created
    - Volunteer gets task in "My Tasks" dashboard
    - Requirement status → IN_PROGRESS
    - Admin can track progress
    
    **Returns:**
    - 201 Created: Assignment created successfully
    - 400 Bad Request: Volunteer invalid or already assigned
    - 403 Forbidden: Not an admin
    - 404 Not Found: Requirement or volunteer not found
    """
    return await AssignmentService.create_assignment(
        requirement_id,
        assignment_data,
        admin
    )


@router.get(
    "/assignments",
    response_model=List[AssignmentResponse],
    summary="List assignments",
)
async def list_assignments(
    user: UserResponse = Depends(get_current_user)
) -> List[AssignmentResponse]:
    """
    List assignments for current user.
    
    **Authentication:** Required (Any role)
    
    **Access Control:**
    - Admins: See all assignments in their organization
    - Volunteers: See only their own assignments
    
    **Ordering:** Newest first (by assigned_at)
    
    **Returns:**
    - 200 OK: List of assignments (may be empty)
    """
    return await AssignmentService.list_assignments(user)


@router.get(
    "/assignments/{assignment_id}",
    response_model=AssignmentResponse,
    summary="Get assignment by ID",
)
async def get_assignment(
    assignment_id: str,
    user: UserResponse = Depends(get_current_user)
) -> AssignmentResponse:
    """
    Get detailed information about a specific assignment.
    
    **Authentication:** Required (Any role)
    
    **Access Control:**
    - Volunteers can only view their own assignments
    - Admins can view all assignments in their organization
    
    **Returns:**
    - 200 OK: Assignment data
    - 403 Forbidden: Not authorized to view this assignment
    - 404 Not Found: Assignment not found
    """
    return await AssignmentService.get_assignment(assignment_id, user)


@router.put(
    "/assignments/{assignment_id}/status",
    response_model=AssignmentResponse,
    summary="Update assignment status",
)
async def update_assignment_status(
    assignment_id: str,
    status_data: AssignmentUpdateStatus,
    user: UserResponse = Depends(get_current_user)
) -> AssignmentResponse:
    """
    Update assignment status (volunteer marks progress).
    
    **Authentication:** Required (Volunteer or Admin)
    
    **Valid Status Transitions:**
    
    From **ASSIGNED**:
    - → IN_PROGRESS (volunteer starts work)
    - → CANCELLED (admin cancels)
    
    From **IN_PROGRESS**:
    - → COMPLETED (after verification submitted)
    - → CANCELLED (admin cancels)
    
    **Example Request:**
    ```json
    {
        "status": "IN_PROGRESS"
    }
    ```
    
    **Use Cases:**
    - Volunteer starts checking: Set to IN_PROGRESS
    - Verification submitted: Set to COMPLETED (usually done automatically)
    - Admin reassigns: Set to CANCELLED
    
    **Returns:**
    - 200 OK: Assignment updated
    - 400 Bad Request: Invalid status transition
    - 403 Forbidden: Not authorized
    - 404 Not Found: Assignment not found
    """
    return await AssignmentService.update_assignment_status(
        assignment_id,
        status_data,
        user
    )


@router.delete(
    "/assignments/{assignment_id}",
    response_model=AssignmentResponse,
    summary="Cancel assignment",
)
async def cancel_assignment(
    assignment_id: str,
    admin: UserResponse = Depends(get_current_admin)
) -> AssignmentResponse:
    """
    Cancel an assignment (admin override).
    
    **Authentication:** Required (Admin only)
    
    **Use Cases:**
    - Volunteer unavailable
    - Reassigning to different volunteer
    - Requirement no longer needed
    
    **What Happens:**
    - Assignment status → CANCELLED
    - Volunteer task removed from dashboard
    - Admin can create new assignment
    
    **Returns:**
    - 200 OK: Assignment cancelled
    - 403 Forbidden: Not an admin
    - 404 Not Found: Assignment not found
    """
    return await AssignmentService.cancel_assignment(assignment_id, admin)


@router.get(
    "/volunteer/my-tasks",
    response_model=MyTasksResponse,
    summary="Get volunteer's task dashboard",
)
async def get_my_tasks(
    volunteer: UserResponse = Depends(get_current_volunteer)
) -> MyTasksResponse:
    """
    Get volunteer's personalized task dashboard.
    
    **Authentication:** Required (Volunteer only)
    
    **Returns:** Tasks grouped by status with full context
    
    **Response Structure:**
    ```json
    {
        "assigned": [
            {
                "id": "assignment-uuid",
                "requirement_pillar": "VENUE",
                "requirement_type": "wheelchair_ramp",
                "zone_name": "Main Entrance",
                "event_title": "Tech Conference 2024",
                "event_start_date": "2024-07-15T09:00:00Z",
                "event_location": "Convention Center",
                "status": "ASSIGNED",
                ...
            }
        ],
        "in_progress": [...],
        "completed": [...],
        "total_tasks": 15,
        "pending_tasks": 10
    }
    ```
    
    **What's Included:**
    - **assigned**: Tasks not yet started
    - **in_progress**: Tasks currently being checked
    - **completed**: Tasks finished
    - **total_tasks**: Total assigned to volunteer
    - **pending_tasks**: Tasks needing attention (assigned + in_progress)
    
    **Each Task Includes:**
    - Requirement details (pillar, type, target value, criticality)
    - Zone information (name, type)
    - Event context (title, date, location)
    - Assignment status and timestamps
    
    **Use Case:** Volunteer mobile app / web dashboard
    
    **Returns:**
    - 200 OK: Task dashboard
    - 403 Forbidden: Not a volunteer
    """
    return await AssignmentService.get_my_tasks(volunteer)


@router.get(
    "/events/{event_id}/assignments/summary",
    response_model=AssignmentSummary,
    summary="Get assignment summary for event",
)
async def get_assignment_summary(
    event_id: str,
    admin: UserResponse = Depends(get_current_admin)
) -> AssignmentSummary:
    """
    Get assignment statistics for an event (admin dashboard).
    
    **Authentication:** Required (Admin only)
    
    **Use Case:** Admin tracking volunteer progress
    
    **Example Response:**
    ```json
    {
        "total_assignments": 25,
        "assigned": 10,
        "in_progress": 8,
        "completed": 5,
        "cancelled": 2,
        "by_volunteer": {
            "John Volunteer": 10,
            "Jane Volunteer": 8,
            "Bob Volunteer": 7
        },
        "completion_rate": 20.0
    }
    ```
    
    **Metrics:**
    - **total_assignments**: All assignments for event
    - **assigned/in_progress/completed/cancelled**: Count by status
    - **by_volunteer**: Task distribution across volunteers
    - **completion_rate**: Percentage completed (0-100)
    
    **Returns:**
    - 200 OK: Assignment summary
    - 403 Forbidden: Not an admin
    - 404 Not Found: Event not found
    """
    return await AssignmentService.get_assignment_summary(event_id, admin)
