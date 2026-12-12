"""
Verification service for accessibility check submission and management.

This service handles the submission of verification results by volunteers,
including automatic issue creation for FAIL/PARTIAL results and updating
requirement and assignment statuses.
"""

from typing import List, Optional
from datetime import datetime
from app.database import supabase
from app.models.verification import (
    VerificationCreate,
    VerificationResponse,
    VerificationWithDetails,
    VerificationHistory,
    VerificationSummary,
)
from app.models.issue import auto_determine_severity
from app.models.user import UserResponse
from app.services.assignment_service import AssignmentService
from app.services.requirement_service import RequirementService
from app.utils.enums import (
    VerificationResult,
    RequirementStatus,
    AssignmentStatus,
    IssueStatus,
)
from app.utils.exceptions import (
    ResourceNotFoundError,
    ValidationError,
    AuthorizationError,
    DatabaseError,
)


class VerificationService:
    """Service class for verification operations."""
    
    @staticmethod
    async def submit_verification(
        assignment_id: str,
        verification_data: VerificationCreate,
        user: UserResponse
    ) -> VerificationResponse:
        """
        Submit a verification result for an assignment.
        
        This is the core volunteer workflow endpoint. It:
        1. Validates the volunteer owns this assignment
        2. Creates the verification record
        3. Updates requirement status based on result
        4. Updates assignment status to COMPLETED
        5. Auto-creates issues for FAIL/PARTIAL results
        
        Business Rules:
        - Only assigned volunteer can submit
        - Assignment must be in ASSIGNED or IN_PROGRESS status
        - Notes required for FAIL/PARTIAL (enforced by Pydantic)
        - Requirement status updated: PASS→VERIFIED, FAIL→FAILED, etc.
        - Issues auto-created with appropriate severity
        
        Args:
            assignment_id: Assignment UUID
            verification_data: Verification submission data
            user: Authenticated volunteer
        
        Returns:
            Created verification
        
        Raises:
            AuthorizationError: User doesn't own assignment
            ValidationError: Assignment already completed
        """
        try:
            # Get assignment and verify ownership
            assignment = await AssignmentService.get_assignment(assignment_id, user)
            
            if assignment.volunteer_id != user.id:
                raise AuthorizationError(
                    "You can only submit verifications for your own assignments"
                )
            
            # Verify assignment is in a verifiable status (ASSIGNED or IN_PROGRESS)
            if assignment.status == AssignmentStatus.COMPLETED:
                raise ValidationError(
                    "Assignment already completed. Cannot submit another verification."
                )
            if assignment.status not in (AssignmentStatus.ASSIGNED, AssignmentStatus.IN_PROGRESS):
                raise ValidationError(
                    f"Cannot submit verification for assignment with status {assignment.status.value}"
                )
            
            # Get requirement details (needed for issue creation)
            requirement = await RequirementService.get_requirement(
                assignment.requirement_id,
                user
            )
            
            # Prepare verification data
            insert_data = {
                **verification_data.model_dump(),
                "assignment_id": assignment_id,
                "volunteer_id": user.id,
                "result": verification_data.result.value,
                "verified_at": datetime.utcnow().isoformat(),
                "created_at": datetime.utcnow().isoformat(),
            }
            
            # Insert verification
            verification_response = supabase.table("verifications")\
                .insert(insert_data)\
                .execute()
            
            if not verification_response.data:
                raise DatabaseError("Failed to create verification")
            
            verification = VerificationResponse(**verification_response.data[0])
            
            # Update requirement status based on result
            new_requirement_status = VerificationService._determine_requirement_status(
                verification_data.result
            )
            
            supabase.table("requirements")\
                .update({
                    "status": new_requirement_status.value,
                    "updated_at": datetime.utcnow().isoformat()
                })\
                .eq("id", assignment.requirement_id)\
                .execute()
            
            # Update assignment status to COMPLETED
            supabase.table("assignments")\
                .update({
                    "status": AssignmentStatus.COMPLETED.value,
                    "completed_at": datetime.utcnow().isoformat(),
                    "updated_at": datetime.utcnow().isoformat()
                })\
                .eq("id", assignment_id)\
                .execute()
            
            # Create issue if result is FAIL or PARTIAL
            if verification_data.result in [VerificationResult.FAIL, VerificationResult.PARTIAL]:
                await VerificationService._create_issue_from_verification(
                    verification.id,
                    requirement,
                    verification_data
                )
            
            return verification
        
        except (ResourceNotFoundError, AuthorizationError, ValidationError, DatabaseError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to submit verification: {str(e)}")
    
    @staticmethod
    def _determine_requirement_status(result: VerificationResult) -> RequirementStatus:
        """
        Determine requirement status based on verification result.
        
        Mapping:
        - PASS → VERIFIED
        - FAIL → FAILED
        - PARTIAL → VERIFIED (but with issue tracked)
        - NOT_APPLICABLE → NOT_APPLICABLE
        """
        status_mapping = {
            VerificationResult.PASS: RequirementStatus.VERIFIED,
            VerificationResult.FAIL: RequirementStatus.FAILED,
            VerificationResult.PARTIAL: RequirementStatus.VERIFIED,  # Still counts as checked
            VerificationResult.NOT_APPLICABLE: RequirementStatus.NOT_APPLICABLE,
        }
        return status_mapping[result]
    
    @staticmethod
    async def _create_issue_from_verification(
        verification_id: str,
        requirement,
        verification_data: VerificationCreate
    ) -> None:
        """
        Automatically create an issue for FAIL/PARTIAL verification.
        
        Severity is determined automatically based on:
        - Verification result (FAIL is more severe than PARTIAL)
        - Requirement criticality (REQUIRED is more severe than RECOMMENDED)
        
        Args:
            verification_id: UUID of the verification
            requirement: Requirement that failed
            verification_data: Verification submission data
        """
        try:
            # Determine severity automatically
            severity = auto_determine_severity(
                verification_data.result.value,
                requirement.criticality.value
            )
            
            # Build issue description from verification notes
            description = verification_data.notes or \
                f"{requirement.requirement_type} check resulted in {verification_data.result.value}"
            
            # Create issue
            issue_data = {
                "verification_id": verification_id,
                "requirement_id": requirement.id,
                "description": description,
                "severity": severity.value,
                "status": IssueStatus.OPEN.value,
                "created_at": datetime.utcnow().isoformat(),
                "updated_at": datetime.utcnow().isoformat(),
            }
            
            supabase.table("issues").insert(issue_data).execute()
        
        except Exception as e:
            # Log error but don't fail the verification
            # Issues are helpful but not critical to the verification process
            print(f"Warning: Failed to create issue: {str(e)}")
    
    @staticmethod
    async def get_verification(
        verification_id: str,
        user: UserResponse
    ) -> VerificationResponse:
        """
        Get verification by ID with access check.
        
        Args:
            verification_id: Verification UUID
            user: Authenticated user
        
        Returns:
            Verification data
        """
        try:
            response = supabase.table("verifications")\
                .select("*")\
                .eq("id", verification_id)\
                .single()\
                .execute()
            
            if not response.data:
                raise ResourceNotFoundError("Verification", verification_id)
            
            verification_data = response.data
            
            # Verify user has access (get assignment to check ownership/event access)
            await AssignmentService.get_assignment(
                verification_data["assignment_id"],
                user
            )
            
            return VerificationResponse(**verification_data)
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to fetch verification: {str(e)}")
    
    @staticmethod
    async def get_verification_history(
        requirement_id: str,
        user: UserResponse
    ) -> VerificationHistory:
        """
        Get all verifications for a requirement (audit trail).
        
        Shows complete history of checks for transparency.
        Multiple volunteers may check the same requirement over time.
        
        Args:
            requirement_id: Requirement UUID
            user: Authenticated user
        
        Returns:
            Verification history
        """
        try:
            # Verify user has access to requirement
            requirement = await RequirementService.get_requirement(requirement_id, user)
            
            # Get all verifications via assignments
            assignments_response = supabase.table("assignments")\
                .select("id")\
                .eq("requirement_id", requirement_id)\
                .execute()
            
            assignment_ids = [a["id"] for a in assignments_response.data]
            
            if not assignment_ids:
                return VerificationHistory(
                    requirement_id=requirement_id,
                    requirement_pillar=requirement.pillar.value,
                    requirement_type=requirement.requirement_type,
                    verifications=[],
                    total_verifications=0,
                    latest_result=None
                )
            
            # Get verifications for these assignments
            verifications_response = supabase.table("verifications")\
                .select("*")\
                .in_("assignment_id", assignment_ids)\
                .order("verified_at", desc=True)\
                .execute()
            
            verifications = [
                VerificationResponse(**v) for v in verifications_response.data
            ]
            
            latest_result = verifications[0].result if verifications else None
            
            return VerificationHistory(
                requirement_id=requirement_id,
                requirement_pillar=requirement.pillar.value,
                requirement_type=requirement.requirement_type,
                verifications=verifications,
                total_verifications=len(verifications),
                latest_result=latest_result
            )
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to fetch verification history: {str(e)}")
    
    @staticmethod
    async def get_verification_summary(
        event_id: str,
        user: UserResponse
    ) -> VerificationSummary:
        """
        Get verification statistics for an event.
        
        Provides pass rates and result distribution for dashboards.
        
        Args:
            event_id: Event UUID
            user: Authenticated user
        
        Returns:
            Verification summary
        """
        try:
            # Get all requirements for event
            requirements = await RequirementService.list_requirements(event_id, user)
            requirement_ids = [r.id for r in requirements]
            
            if not requirement_ids:
                return VerificationSummary(
                    total_verifications=0,
                    pass_count=0,
                    fail_count=0,
                    partial_count=0,
                    not_applicable_count=0,
                    by_pillar={},
                    pass_rate=0.0
                )
            
            # Get all assignments for these requirements
            assignments_response = supabase.table("assignments")\
                .select("id, requirement_id")\
                .in_("requirement_id", requirement_ids)\
                .execute()
            
            assignment_ids = [a["id"] for a in assignments_response.data]
            
            if not assignment_ids:
                return VerificationSummary(
                    total_verifications=0,
                    pass_count=0,
                    fail_count=0,
                    partial_count=0,
                    not_applicable_count=0,
                    by_pillar={},
                    pass_rate=0.0
                )
            
            # Get all verifications
            verifications_response = supabase.table("verifications")\
                .select("*")\
                .in_("assignment_id", assignment_ids)\
                .execute()
            
            verifications = verifications_response.data
            
            # Calculate counts
            total = len(verifications)
            pass_count = sum(1 for v in verifications if v["result"] == "PASS")
            fail_count = sum(1 for v in verifications if v["result"] == "FAIL")
            partial_count = sum(1 for v in verifications if v["result"] == "PARTIAL")
            not_applicable_count = sum(1 for v in verifications if v["result"] == "NOT_APPLICABLE")
            
            # Group by pillar
            by_pillar = {}
            req_map = {r.id: r for r in requirements}
            
            for verification in verifications:
                # Find requirement for this verification
                assignment_id = verification["assignment_id"]
                assignment_data = next(
                    (a for a in assignments_response.data if a["id"] == assignment_id),
                    None
                )
                
                if assignment_data:
                    requirement = req_map.get(assignment_data["requirement_id"])
                    if requirement:
                        pillar = requirement.pillar.value
                        if pillar not in by_pillar:
                            by_pillar[pillar] = {"PASS": 0, "FAIL": 0, "PARTIAL": 0, "NOT_APPLICABLE": 0}
                        by_pillar[pillar][verification["result"]] += 1
            
            # Calculate pass rate
            pass_rate = (pass_count / total * 100) if total > 0 else 0.0
            
            return VerificationSummary(
                total_verifications=total,
                pass_count=pass_count,
                fail_count=fail_count,
                partial_count=partial_count,
                not_applicable_count=not_applicable_count,
                by_pillar=by_pillar,
                pass_rate=round(pass_rate, 2)
            )
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to generate verification summary: {str(e)}")
