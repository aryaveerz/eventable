"""
Verification Routes

API endpoints for volunteer verification submission and tracking.

Endpoints:
- POST /assignments/{assignment_id}/verify - Submit verification for assignment
- GET /verifications/{verification_id} - Get verification details
- GET /requirements/{requirement_id}/history - Get verification history for requirement
- GET /events/{event_id}/verifications/summary - Get verification summary for event

Business Logic:
- Volunteers submit verifications with proof and results
- Failed verifications auto-create issues
- Verification history tracks requirement status over time
"""

from fastapi import APIRouter, Depends, HTTPException, status
from app.models.verification import (
    VerificationCreate,
    VerificationResponse,
    VerificationWithDetails,
    VerificationHistory,
    VerificationSummary,
)
from app.models.user import UserResponse
from app.services.verification_service import VerificationService
from app.dependencies import get_current_user
from app.utils.exceptions import EventAbleException


router = APIRouter(
    tags=["Verifications"],
)


@router.post(
    "/assignments/{assignment_id}/verify",
    response_model=VerificationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit verification for assignment",
    description=(
        "Submit a verification result for an assignment. "
        "Creates verification record, updates requirement and assignment status, "
        "and auto-creates issues for FAIL/PARTIAL results. "
        "Only the assigned volunteer can submit verification."
    ),
)
async def submit_verification(
    assignment_id: str,
    verification_data: VerificationCreate,
    current_user: UserResponse = Depends(get_current_user),
):
    """
    Submit verification for an assignment.
    
    Workflow:
    1. Validates volunteer is assigned to this assignment
    2. Creates verification record
    3. Updates requirement status based on result
    4. Updates assignment status to COMPLETED
    5. Auto-creates issue if result is FAIL or PARTIAL
    
    Args:
    - assignment_id: UUID of the assignment being verified
    - verification_data: Verification details (result, proof, notes)
    - current_user: Authenticated user (must be assigned volunteer)
    
    Returns:
    - Created verification record
    
    Raises:
    - 404: Assignment not found
    - 403: User not assigned to this assignment
    - 400: Validation errors
    """
    try:
        verification = await VerificationService.submit_verification(
            assignment_id=assignment_id,
            verification_data=verification_data,
            user=current_user,
        )
        return verification
    except EventAbleException:
        raise
    except Exception as e:
        # Business logic errors handled by service layer exceptions
        error_msg = str(e).lower()
        if "not found" in error_msg:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=str(e),
            )
        elif "authorization" in error_msg or "permission" in error_msg:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=str(e),
            )
        elif "validation" in error_msg:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(e),
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to submit verification: {str(e)}",
            )


@router.get(
    "/verifications/{verification_id}",
    response_model=VerificationResponse,
    summary="Get verification details",
    description="Get detailed information about a verification.",
)
async def get_verification(
    verification_id: str,
    current_user: UserResponse = Depends(get_current_user),
):
    """
    Get verification details.
    
    Returns verification data:
    - Verification data (result, proof, notes)
    - Assignment ID and volunteer ID
    - Timestamps
    
    Args:
    - verification_id: UUID of the verification
    - current_user: Authenticated user
    
    Returns:
    - Verification data
    
    Raises:
    - 404: Verification not found
    """
    try:
        verification = await VerificationService.get_verification(
            verification_id=verification_id,
            user=current_user,
        )
        return verification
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
                detail=f"Failed to fetch verification: {str(e)}",
            )


@router.get(
    "/requirements/{requirement_id}/history",
    response_model=VerificationHistory,
    summary="Get verification history for requirement",
    description=(
        "Get complete verification history for a requirement. "
        "Shows all verification attempts with timestamps."
    ),
)
async def get_requirement_history(
    requirement_id: str,
    current_user: UserResponse = Depends(get_current_user),
):
    """
    Get verification history for a requirement.
    
    Shows:
    - Requirement pillar and type
    - All verification attempts (newest first)
    - Results and timestamps
    - Total verification count
    - Latest result
    
    Useful for:
    - Tracking requirement verification progress
    - Auditing verification attempts
    - Understanding requirement status changes
    
    Args:
    - requirement_id: UUID of the requirement
    - current_user: Authenticated user
    
    Returns:
    - Requirement info with verification history
    
    Raises:
    - 404: Requirement not found
    """
    try:
        history = await VerificationService.get_verification_history(
            requirement_id=requirement_id,
            user=current_user,
        )
        return history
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
                detail=f"Failed to fetch verification history: {str(e)}",
            )


@router.get(
    "/events/{event_id}/verifications/summary",
    response_model=VerificationSummary,
    summary="Get verification summary for event",
    description=(
        "Get verification statistics for an event. "
        "Shows total verifications, results breakdown, and pass rate."
    ),
)
async def get_event_verifications_summary(
    event_id: str,
    current_user: UserResponse = Depends(get_current_user),
):
    """
    Get verification summary for event.
    
    Returns:
    - Total verifications submitted
    - Breakdown by result (PASS, FAIL, PARTIAL, NOT_APPLICABLE)
    - Breakdown by pillar
    - Pass rate percentage
    
    Useful for:
    - Event dashboard
    - Progress tracking
    - Identifying problem areas
    
    Args:
    - event_id: UUID of the event
    - current_user: Authenticated user
    
    Returns:
    - Verification statistics and summary
    
    Raises:
    - 404: Event not found
    """
    try:
        summary = await VerificationService.get_verification_summary(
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
                detail=f"Failed to fetch verification summary: {str(e)}",
            )
