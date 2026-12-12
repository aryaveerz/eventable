"""
Custom exception classes for domain-specific errors.

We define specific exceptions for different error types to provide clear,
actionable error messages to API clients. This is better than generic
"Something went wrong" messages.
"""

from fastapi import HTTPException, status


class EventAbleException(HTTPException):
    """Base exception for all EventAble-specific errors."""
    
    def __init__(self, status_code: int, detail: str):
        super().__init__(status_code=status_code, detail=detail)


class AuthenticationError(EventAbleException):
    """Raised when authentication fails (invalid credentials, expired token)."""
    
    def __init__(self, detail: str = "Invalid authentication credentials"):
        super().__init__(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=detail
        )


class AuthorizationError(EventAbleException):
    """Raised when user lacks permission for the requested action."""
    
    def __init__(self, detail: str = "You do not have permission to perform this action"):
        super().__init__(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=detail
        )


class ResourceNotFoundError(EventAbleException):
    """Raised when a requested resource doesn't exist."""
    
    def __init__(self, resource_type: str, resource_id: str = None):
        detail = f"{resource_type} not found"
        if resource_id:
            detail += f" (ID: {resource_id})"
        super().__init__(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=detail
        )


class ResourceAlreadyExistsError(EventAbleException):
    """Raised when trying to create a resource that already exists."""
    
    def __init__(self, resource_type: str, detail: str = None):
        message = detail or f"{resource_type} already exists"
        super().__init__(
            status_code=status.HTTP_409_CONFLICT,
            detail=message
        )


class ValidationError(EventAbleException):
    """Raised when business logic validation fails."""
    
    def __init__(self, detail: str):
        super().__init__(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=detail
        )


class DatabaseError(EventAbleException):
    """Raised when a database operation fails."""
    
    def __init__(self, detail: str = "A database error occurred"):
        super().__init__(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=detail
        )


class ExternalServiceError(EventAbleException):
    """Raised when an external service (Supabase, Gemini) fails."""
    
    def __init__(self, service_name: str, detail: str = None):
        message = detail or f"{service_name} service is currently unavailable"
        super().__init__(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=message
        )
