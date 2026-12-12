"""Business logic services."""

from .auth_service import AuthService
from .event_service import EventService
from .zone_service import ZoneService
from .requirement_service import RequirementService
from .assignment_service import AssignmentService
from .verification_service import VerificationService
from .issue_service import IssueService
from .public_service import PublicService
from .feedback_service import FeedbackService

# AI services - optional for Python 3.14 compatibility
try:
    from .gemini_service import GeminiService, genai
    from .analytics_service import AnalyticsService
    AI_AVAILABLE = genai is not None
    if not AI_AVAILABLE:
        print("AI services unavailable (Python 3.14 protobuf compatibility)")
except (ImportError, TypeError) as e:
    GeminiService = None
    AnalyticsService = None
    AI_AVAILABLE = False
    print(f"AI services unavailable (Python 3.14 compatibility): {e}")

__all__ = [
    "AuthService",
    "EventService",
    "ZoneService",
    "RequirementService",
    "AssignmentService",
    "VerificationService",
    "IssueService",
    "PublicService",
    "FeedbackService",
    "GeminiService",
    "AnalyticsService",
    "AI_AVAILABLE",
]
