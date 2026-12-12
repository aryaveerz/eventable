"""API route modules."""

from .auth import router as auth_router
from .events import router as events_router
from .zones import router as zones_router
from .requirements import router as requirements_router
from .assignments import router as assignments_router
from .verifications import router as verifications_router
from .issues import router as issues_router
from .public import router as public_router
from .feedback import router as feedback_router
from .analytics import router as analytics_router

__all__ = [
    "auth_router",
    "events_router",
    "zones_router",
    "requirements_router",
    "assignments_router",
    "verifications_router",
    "issues_router",
    "public_router",
    "feedback_router",
    "analytics_router",
]
