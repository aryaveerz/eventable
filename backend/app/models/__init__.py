"""Pydantic models for request/response validation."""

from .user import (
    UserBase,
    UserCreate,
    UserLogin,
    UserResponse,
    TokenResponse,
    TokenData,
)

from .event import (
    EventBase,
    EventCreate,
    EventUpdate,
    EventResponse,
    EventWithStats,
    EventListResponse,
)

from .zone import (
    ZoneBase,
    ZoneCreate,
    ZoneUpdate,
    ZoneResponse,
    ZoneWithChildren,
    ZoneTreeResponse,
    ZoneReorderRequest,
)

from .requirement import (
    RequirementBase,
    RequirementCreate,
    RequirementUpdate,
    RequirementResponse,
    RequirementWithDetails,
    RequirementSummary,
    REQUIREMENT_TYPES,
    validate_requirement_type,
    get_requirement_types_for_pillar,
)

from .assignment import (
    AssignmentBase,
    AssignmentCreate,
    AssignmentUpdateStatus,
    AssignmentResponse,
    AssignmentWithDetails,
    MyTasksResponse,
    AssignmentSummary,
)

from .verification import (
    VerificationBase,
    VerificationCreate,
    VerificationResponse,
    VerificationWithDetails,
    VerificationHistory,
    PhotoUploadResponse,
    VerificationSummary,
)

from .issue import (
    IssueBase,
    IssueCreate,
    IssueUpdate,
    IssueResponse,
    IssueWithDetails,
    IssueSummary,
    auto_determine_severity,
)

from .feedback import (
    FeedbackBase,
    FeedbackCreate,
    FeedbackResponse,
    FeedbackWithAnalysis,
    FeedbackSummary,
)

from .public import (
    PublicEventResponse,
    PublicEventDetail,
    AccessibilityStats,
    PillarScore,
    PublicZoneInfo,
    PublicRequirementInfo,
)

from .analytics import (
    AnalyzeRequest,
    AnalysisResult,
    CategoryDistribution,
    FeedbackCategorization,
    InsightsResponse,
    PillarInsight,
    AnalysisProgress,
    ThemeExtraction,
)

__all__ = [
    # User models
    "UserBase",
    "UserCreate",
    "UserLogin",
    "UserResponse",
    "TokenResponse",
    "TokenData",
    # Event models
    "EventBase",
    "EventCreate",
    "EventUpdate",
    "EventResponse",
    "EventWithStats",
    "EventListResponse",
    # Zone models
    "ZoneBase",
    "ZoneCreate",
    "ZoneUpdate",
    "ZoneResponse",
    "ZoneWithChildren",
    "ZoneTreeResponse",
    "ZoneReorderRequest",
    # Requirement models
    "RequirementBase",
    "RequirementCreate",
    "RequirementUpdate",
    "RequirementResponse",
    "RequirementWithDetails",
    "RequirementSummary",
    "REQUIREMENT_TYPES",
    "validate_requirement_type",
    "get_requirement_types_for_pillar",
    # Assignment models
    "AssignmentBase",
    "AssignmentCreate",
    "AssignmentUpdateStatus",
    "AssignmentResponse",
    "AssignmentWithDetails",
    "MyTasksResponse",
    "AssignmentSummary",
    # Verification models
    "VerificationBase",
    "VerificationCreate",
    "VerificationResponse",
    "VerificationWithDetails",
    "VerificationHistory",
    "PhotoUploadResponse",
    "VerificationSummary",
    # Issue models
    "IssueBase",
    "IssueCreate",
    "IssueUpdate",
    "IssueResponse",
    "IssueWithDetails",
    "IssueSummary",
    "auto_determine_severity",
    # Feedback models
    "FeedbackBase",
    "FeedbackCreate",
    "FeedbackResponse",
    "FeedbackWithAnalysis",
    "FeedbackSummary",
    # Public models
    "PublicEventResponse",
    "PublicEventDetail",
    "AccessibilityStats",
    "PillarScore",
    "PublicZoneInfo",
    "PublicRequirementInfo",
    # Analytics models
    "AnalyzeRequest",
    "AnalysisResult",
    "CategoryDistribution",
    "FeedbackCategorization",
    "InsightsResponse",
    "PillarInsight",
    "AnalysisProgress",
    "ThemeExtraction",
]
