"""Utility modules for the application."""

from .enums import (
    UserRole,
    EventStatus,
    ZoneType,
    AccessibilityPillar,
    RequirementCriticality,
    RequirementStatus,
    AssignmentStatus,
    VerificationResult,
    IssueSeverity,
    IssueStatus,
    FeedbackSentiment,
    FeedbackCategory,
)

from .exceptions import (
    EventAbleException,
    AuthenticationError,
    AuthorizationError,
    ResourceNotFoundError,
    ResourceAlreadyExistsError,
    ValidationError,
    DatabaseError,
    ExternalServiceError,
)
from .validators import validate_uuid

__all__ = [
    # Enums
    "UserRole",
    "EventStatus",
    "ZoneType",
    "AccessibilityPillar",
    "RequirementCriticality",
    "RequirementStatus",
    "AssignmentStatus",
    "VerificationResult",
    "IssueSeverity",
    "IssueStatus",
    "FeedbackSentiment",
    "FeedbackCategory",
    # Exceptions
    "EventAbleException",
    "AuthenticationError",
    "AuthorizationError",
    "ResourceNotFoundError",
    "ResourceAlreadyExistsError",
    "ValidationError",
    "DatabaseError",
    "ExternalServiceError",
    # Validators
    "validate_uuid",
]
