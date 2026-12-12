"""
Enumeration types used throughout the application.

We use Python Enums to ensure type safety and prevent invalid values from
entering the database. All enums are stored as strings in the database for
readability and easier debugging.
"""

from enum import Enum


class UserRole(str, Enum):
    """
    User roles for role-based access control.
    
    - ADMIN: Full access to organization's events, can create/edit/delete
    - VOLUNTEER: Can view assigned tasks and submit verifications
    - PUBLIC: Anonymous users, can view published events and submit feedback
    """
    ADMIN = "ADMIN"
    VOLUNTEER = "VOLUNTEER"
    PUBLIC = "PUBLIC"


class EventStatus(str, Enum):
    """
    Event lifecycle states.
    
    - DRAFT: Event is being prepared, not visible to volunteers or public
    - PUBLISHED: Event is live, volunteers can be assigned, public can view
    - COMPLETED: Event has ended, all verifications are done
    - CANCELLED: Event was cancelled, kept for record-keeping
    """
    DRAFT = "DRAFT"
    PUBLISHED = "PUBLISHED"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"


class ZoneType(str, Enum):
    """
    Hierarchical zone types for organizing event spaces.
    
    Typical hierarchy: VENUE → BUILDING → FLOOR → ROOM/AREA
    Example: "Stadium" → "Main Stand" → "Level 2" → "Section A"
    """
    VENUE = "VENUE"
    BUILDING = "BUILDING"
    FLOOR = "FLOOR"
    ROOM = "ROOM"
    AREA = "AREA"


class AccessibilityPillar(str, Enum):
    """
    Four pillars of event accessibility (core framework).
    
    - VENUE: Physical access (ramps, elevators, parking, entrances)
    - COMMUNICATION: Information access (signage, announcements, interpreters)
    - SEATING: Seating arrangements (wheelchair spaces, companion seating)
    - FACILITIES: Amenities (restrooms, water fountains, concessions)
    """
    VENUE = "VENUE"
    COMMUNICATION = "COMMUNICATION"
    SEATING = "SEATING"
    FACILITIES = "FACILITIES"


class RequirementCriticality(str, Enum):
    """
    Importance level of accessibility requirements.
    
    - REQUIRED: Must be met for event to be accessible (legal requirements)
    - IMPORTANT: Should be met for good accessibility (best practices)
    - RECOMMENDED: Nice to have, improves experience (enhancement)
    """
    REQUIRED = "REQUIRED"
    IMPORTANT = "IMPORTANT"
    RECOMMENDED = "RECOMMENDED"


class RequirementStatus(str, Enum):
    """
    Status of a requirement's verification.
    
    - PENDING: Not yet checked by volunteer
    - IN_PROGRESS: Volunteer is currently checking
    - VERIFIED: Check completed and passed
    - FAILED: Check completed but requirement not met
    - NOT_APPLICABLE: Requirement doesn't apply to this zone
    """
    PENDING = "PENDING"
    IN_PROGRESS = "IN_PROGRESS"
    VERIFIED = "VERIFIED"
    FAILED = "FAILED"
    NOT_APPLICABLE = "NOT_APPLICABLE"


class AssignmentStatus(str, Enum):
    """
    Status of a volunteer assignment.
    
    - AVAILABLE: No one assigned yet, open for volunteers
    - ASSIGNED: Assigned to a volunteer but not started
    - IN_PROGRESS: Volunteer is actively working on it
    - COMPLETED: Volunteer submitted verification
    - CANCELLED: Assignment was cancelled or reassigned
    """
    AVAILABLE = "AVAILABLE"
    ASSIGNED = "ASSIGNED"
    IN_PROGRESS = "IN_PROGRESS"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"


class VerificationResult(str, Enum):
    """
    Result of a volunteer's accessibility check.
    
    - PASS: Requirement is fully met
    - FAIL: Requirement is not met at all (creates HIGH severity issue)
    - PARTIAL: Requirement is partially met (creates MEDIUM severity issue)
    - NOT_APPLICABLE: Requirement doesn't apply here
    """
    PASS = "PASS"
    FAIL = "FAIL"
    PARTIAL = "PARTIAL"
    NOT_APPLICABLE = "NOT_APPLICABLE"


class IssueSeverity(str, Enum):
    """
    Severity level of accessibility issues.
    
    - CRITICAL: Safety hazard or legal violation, must fix immediately
    - HIGH: Major accessibility barrier, should fix before event
    - MEDIUM: Noticeable issue, fix if possible
    - LOW: Minor inconvenience, improvement opportunity
    """
    CRITICAL = "CRITICAL"
    HIGH = "HIGH"
    MEDIUM = "MEDIUM"
    LOW = "LOW"


class IssueStatus(str, Enum):
    """
    Status of issue resolution.
    
    - OPEN: Issue identified, not yet addressed
    - IN_PROGRESS: Team is working on fixing it
    - RESOLVED: Issue has been fixed
    - CLOSED: Issue is closed (resolved or won't fix)
    """
    OPEN = "OPEN"
    IN_PROGRESS = "IN_PROGRESS"
    RESOLVED = "RESOLVED"
    CLOSED = "CLOSED"


class FeedbackSentiment(str, Enum):
    """
    AI-detected sentiment from public feedback.
    
    Used by Gemini AI to categorize feedback tone.
    """
    POSITIVE = "POSITIVE"
    NEUTRAL = "NEUTRAL"
    NEGATIVE = "NEGATIVE"


class FeedbackCategory(str, Enum):
    """
    AI-detected category for public feedback.
    
    Maps feedback to accessibility pillars, or UNCATEGORIZED if not related
    to accessibility (e.g., "Food was great").
    """
    VENUE = "VENUE"
    COMMUNICATION = "COMMUNICATION"
    SEATING = "SEATING"
    FACILITIES = "FACILITIES"
    UNCATEGORIZED = "UNCATEGORIZED"
